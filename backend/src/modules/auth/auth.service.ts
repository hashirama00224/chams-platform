import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  /**
   * Résout le tenant côté serveur : sous-domaine si présent, sinon
   * DEFAULT_TENANT_SLUG / DEFAULT_TENANT_ID. Le corps de la requête n'est
   * jamais utilisé comme source de tenant.
   */
  async resolveTenantId(host?: string): Promise<string> {
    const slugSousDomaine = this.extraireSlugSousDomaine(host);

    if (slugSousDomaine) {
      const tenant = await this.prisma.tenant.findUnique({ where: { slug: slugSousDomaine } });
      if (!tenant || !tenant.actif) {
        throw new UnauthorizedException('Tenant introuvable');
      }
      return tenant.id;
    }

    const slugConfig = process.env.DEFAULT_TENANT_SLUG;
    if (slugConfig) {
      const tenant = await this.prisma.tenant.findUnique({ where: { slug: slugConfig } });
      if (!tenant || !tenant.actif) {
        throw new UnauthorizedException('Tenant introuvable');
      }
      return tenant.id;
    }

    const idConfig = process.env.DEFAULT_TENANT_ID;
    if (idConfig) {
      const tenant = await this.prisma.tenant.findUnique({ where: { id: idConfig } });
      if (!tenant || !tenant.actif) {
        throw new UnauthorizedException('Tenant introuvable');
      }
      return tenant.id;
    }

    throw new UnauthorizedException(
      'Aucun tenant résolu : configurez DEFAULT_TENANT_SLUG ou un sous-domaine',
    );
  }

  private extraireSlugSousDomaine(host?: string): string | null {
    if (!host) return null;
    const hostname = host.split(':')[0].trim().toLowerCase();
    if (!hostname || hostname === 'localhost') return null;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return null;
    // Domaines de plateforme (ex: xxx.up.railway.app) : le premier label est le
    // nom du service, pas un tenant -> retomber sur DEFAULT_TENANT_*.
    if (hostname.endsWith('.railway.app')) return null;

    const labels = hostname.split('.');
    const estLocalhost = hostname.endsWith('.localhost');
    // Un vrai sous-domaine a au moins 3 labels (ex: tenant.chams.ci).
    // En développement, tenant.localhost est accepté.
    if (!estLocalhost && labels.length < 3) return null;

    const slug = labels[0];
    if (!slug || ['www', 'api', 'app'].includes(slug)) return null;
    return slug;
  }

  async validateUser(email: string, password: string, tenantId: string) {
    const user = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId, email } },
    });

    if (!user) {
      throw new UnauthorizedException('Identifiants invalides');
    }

    if (!user.actif) {
      throw new ForbiddenException('Compte inactif : en attente de validation');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Identifiants invalides');
    }

    // Mettre à jour lastLogin
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    return user;
  }

  async login(email: string, password: string, host?: string) {
    const tenantId = await this.resolveTenantId(host);

    // `users` et `refresh_tokens` sont interrogées dans la transaction tenant
    // (RLS forcée, S0.6).
    return this.prisma.withTenant(tenantId, async () => {
      const user = await this.validateUser(email, password, tenantId);

      const payload = {
        sub: user.id,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
      };

      const accessToken = this.jwtService.sign(payload, { expiresIn: '15m' });
      const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

      // Stocker le refresh token (upsert pour gérer les connexions concurrentes)
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const tokenHash = hashToken(refreshToken);
      await this.prisma.refreshToken.upsert({
        where: { tokenHash },
        update: { expiresAt },
        create: {
          userId: user.id,
          tokenHash,
          token: refreshToken,
          expiresAt,
        },
      });

      return {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          email: user.email,
          nom: user.nom,
          prenom: user.prenom,
          role: user.role,
          tenantId: user.tenantId,
          clientId: user.clientId,
        },
      };
    });
  }

  async register(
    data: {
      email: string;
      motDePasse: string;
      nom: string;
      tel?: string;
      typeClient?: string;
      adresse?: string;
    },
    host?: string,
  ) {
    const tenantId = await this.resolveTenantId(host);

    return this.prisma.withTenant(tenantId, async () => {
      const existing = await this.prisma.user.findUnique({
        where: { tenantId_email: { tenantId, email: data.email } },
      });

      if (existing) {
        throw new ConflictException('Un utilisateur avec cet email existe déjà');
      }

      const passwordHash = await bcrypt.hash(data.motDePasse, 12);

      // Créer le client associé + utilisateur inactif dans une transaction
      const result = await this.prisma.$transaction(async (tx) => {
        const nomComplet = data.nom.trim();
        const client = await tx.client.create({
          data: {
            tenantId,
            nom: nomComplet,
            type: data.typeClient || 'Particulier',
            tel: data.tel || null,
            responsable: nomComplet,
            adresse: data.adresse || null,
            actif: true,
          },
        });

        const user = await tx.user.create({
          data: {
            tenantId,
            email: data.email,
            passwordHash,
            nom: nomComplet,
            prenom: '',
            role: 'CLIENT',
            clientId: client.id,
            actif: false, // Inactif jusqu'à validation admin (S0.3)
          },
        });

        return { user, client };
      });

      return {
        id: result.user.id,
        email: result.user.email,
        nom: result.user.nom,
        role: result.user.role,
        clientId: result.client.id,
        actif: false,
      };
    });
  }

  async refreshToken(token: string) {
    let payloadToken: { tenantId?: string };
    try {
      payloadToken = this.jwtService.verify<{ tenantId?: string }>(token);
    } catch {
      throw new UnauthorizedException('Refresh token invalide ou expiré');
    }
    if (!payloadToken?.tenantId) {
      throw new UnauthorizedException('Refresh token invalide ou expiré');
    }

    return this.prisma.withTenant(payloadToken.tenantId, async () => {
      const stored = await this.prisma.refreshToken.findUnique({
        where: { tokenHash: hashToken(token) },
        include: { user: true },
      });

      if (!stored || stored.expiresAt < new Date()) {
        throw new UnauthorizedException('Refresh token invalide ou expiré');
      }

      const user = stored.user;
      if (!user.actif || user.tenantId !== payloadToken.tenantId) {
        throw new UnauthorizedException('Compte désactivé');
      }

      // Supprimer l'ancien refresh token (rotation, idempotent : un refresh
      // concurrent peut l'avoir déjà supprimé)
      await this.prisma.refreshToken.deleteMany({ where: { id: stored.id } });

      const payload = {
        sub: user.id,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
      };

      const accessToken = this.jwtService.sign(payload, { expiresIn: '15m' });
      const newRefreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

      // `upsert` rend la rotation idempotente : deux requêtes de refresh
      // concurrentes peuvent produire le même jeton signé dans la même seconde.
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const newTokenHash = hashToken(newRefreshToken);
      await this.prisma.refreshToken.upsert({
        where: { tokenHash: newTokenHash },
        update: { expiresAt },
        create: {
          userId: user.id,
          tokenHash: newTokenHash,
          token: newRefreshToken,
          expiresAt,
        },
      });

      return { accessToken, refreshToken: newRefreshToken };
    });
  }

  async logout(token: string) {
    await this.prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
}
