import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Comparaison à temps constant de deux empreintes SHA-256 hexadécimales. */
function memeHash(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const EMAIL_REINITIALISATION = 'Chams Entreprise Groups <onboarding@resend.dev>';

/**
 * Domaines des plateformes d'hébergement (PaaS).
 * Sur ces hôtes, le premier label est le nom du service
 * (ex. `chams-platform-production.up.railway.app`) et ne doit JAMAIS être
 * interprété comme un sous-domaine tenant : sinon chaque requête échoue avec
 * « Tenant introuvable ». Ces hôtes utilisent DEFAULT_TENANT_SLUG / ID.
 */
const HOTES_HEBERGEURS = [
  'railway.app',
  'up.railway.app',
  'railway.internal',
  'railway.com',
  'onrender.com',
  'render.com',
  'vercel.app',
  'netlify.app',
  'fly.dev',
  'herokuapp.com',
  'koyeb.app',
];

const SLUGS_TECHNIQUES = ['www', 'api', 'app'];

function estSousDomaineDe(hostname: string, domaine: string): boolean {
  return hostname === domaine || hostname.endsWith(`.${domaine}`);
}

function normaliserHost(host?: string): string {
  if (!host) return '';
  // Certains proxys concatènent plusieurs valeurs ; on garde la première.
  const premier = host.split(',')[0];
  return premier.split(':')[0].trim().toLowerCase().replace(/\.+$/, '');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  /**
   * Secret dédié aux refresh tokens (JWT_REFRESH_SECRET), distinct du secret
   * des access tokens. Repli sur JWT_SECRET pour les environnements de dev
   * qui ne définissent pas la variable.
   */
  private get refreshTokenSecret(): string {
    return process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET!;
  }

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

  /**
   * Liste optionnelle de domaines « métier » portant les sous-domaines tenant
   * (ex. TENANT_BASE_DOMAINS=chams.ci,chams-entreprise.ci). Si elle est définie,
   * seuls ces domaines (et *.localhost en développement) peuvent désigner un
   * tenant par sous-domaine ; tous les autres hôtes (domaine Railway, IP, etc.)
   * utilisent le tenant par défaut.
   */
  private domainesTenant(): string[] | null {
    const brut = (process.env.TENANT_BASE_DOMAINS || '').trim();
    if (!brut) return null;
    const domaines = brut
      .split(',')
      .map((d) => d.trim().toLowerCase().replace(/^\.+/, '').replace(/\/+$/, ''))
      .filter(Boolean);
    return domaines.length ? domaines : null;
  }

  private extraireSlugSousDomaine(host?: string): string | null {
    const hostname = normaliserHost(host);
    if (!hostname || hostname === 'localhost') return null;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return null; // IPv4
    if (hostname.includes(':') || hostname.startsWith('[')) return null; // IPv6

    // Hôte d'hébergement (Railway, Render, Vercel...) : jamais un sous-domaine tenant.
    if (HOTES_HEBERGEURS.some((d) => estSousDomaineDe(hostname, d))) return null;

    const estLocalhost = hostname === 'localhost' || hostname.endsWith('.localhost');
    const domaines = this.domainesTenant();

    if (domaines && !estLocalhost) {
      const domaine = domaines.find((d) => estSousDomaineDe(hostname, d));
      if (!domaine) return null; // domaine personnalisé non déclaré → tenant par défaut
      const suffixe = `.${domaine}`;
      if (!hostname.endsWith(suffixe)) return null; // apex du domaine → tenant par défaut
      const labels = hostname.slice(0, -suffixe.length).split('.').filter(Boolean);
      const slug = labels[0];
      if (!slug || SLUGS_TECHNIQUES.includes(slug)) return null;
      return slug;
    }

    const labels = hostname.split('.');
    // Un vrai sous-domaine a au moins 3 labels (ex: tenant.chams.ci).
    // En développement, tenant.localhost est accepté.
    if (!estLocalhost && labels.length < 3) return null;

    const slug = labels[0];
    if (!slug || SLUGS_TECHNIQUES.includes(slug)) return null;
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
      const refreshToken = this.jwtService.sign(payload, {
        secret: this.refreshTokenSecret,
        expiresIn: '7d',
      });

      // Stocker le refresh token (upsert pour gérer les connexions concurrentes)
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const tokenHash = hashToken(refreshToken);
      await this.prisma.refreshToken.upsert({
        where: { tokenHash },
        update: { expiresAt },
        create: {
          userId: user.id,
          tokenHash,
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
      payloadToken = this.jwtService.verify<{ tenantId?: string }>(token, {
        secret: this.refreshTokenSecret,
      });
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
      const newRefreshToken = this.jwtService.sign(payload, {
        secret: this.refreshTokenSecret,
        expiresIn: '7d',
      });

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
          expiresAt,
        },
      });

      return { accessToken, refreshToken: newRefreshToken };
    });
  }

  // ---------------------------------------------------------------------------
  // Profil du compte connecté (client ou personnel)
  // ---------------------------------------------------------------------------

  private async chargerProfil(tenantId: string, userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { client: true },
    });
    if (!user || user.tenantId !== tenantId) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }
    const client = user.client;
    return {
      user: {
        id: user.id,
        email: user.email,
        nom: user.nom,
        prenom: user.prenom,
        role: user.role,
        tenantId: user.tenantId,
        clientId: user.clientId,
      },
      client: client
        ? {
            id: client.id,
            nom: client.nom,
            type: client.type,
            tel: client.tel,
            adresse: client.adresse,
            quartier: client.quartier,
            commune: client.commune,
          }
        : null,
    };
  }

  async getProfile(tenantId: string, userId: string) {
    return this.prisma.withTenant(tenantId, () => this.chargerProfil(tenantId, userId));
  }

  async updateProfile(
    tenantId: string,
    userId: string,
    dto: {
      nom?: string;
      prenom?: string;
      tel?: string;
      adresse?: string;
      quartier?: string;
      commune?: string;
    },
  ) {
    return this.prisma.withTenant(tenantId, async () => {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.tenantId !== tenantId) {
        throw new UnauthorizedException('Utilisateur introuvable');
      }

      const donneesUtilisateur: { nom?: string; prenom?: string } = {};
      if (dto.nom !== undefined) {
        const nom = String(dto.nom).trim();
        if (!nom) throw new BadRequestException('Le nom ne peut pas être vide');
        donneesUtilisateur.nom = nom;
      }
      if (dto.prenom !== undefined) {
        donneesUtilisateur.prenom = String(dto.prenom).trim();
      }
      if (Object.keys(donneesUtilisateur).length) {
        await this.prisma.user.update({ where: { id: userId }, data: donneesUtilisateur });
      }

      if (user.clientId) {
        const donneesClient: Record<string, string | null> = {};
        const champs = ['tel', 'adresse', 'quartier', 'commune'] as const;
        for (const champ of champs) {
          if (dto[champ] !== undefined) {
            const valeur = String(dto[champ] ?? '').trim();
            donneesClient[champ] = valeur || null;
          }
        }
        if (Object.keys(donneesClient).length) {
          await this.prisma.client.update({
            where: { id: user.clientId },
            data: donneesClient,
          });
        }
      }

      return this.chargerProfil(tenantId, userId);
    });
  }

  async changePassword(
    tenantId: string,
    userId: string,
    ancienMotDePasse: string,
    nouveauMotDePasse: string,
  ) {
    return this.prisma.withTenant(tenantId, async () => {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.tenantId !== tenantId) {
        throw new UnauthorizedException('Utilisateur introuvable');
      }
      const valide = await bcrypt.compare(ancienMotDePasse, user.passwordHash);
      if (!valide) {
        throw new BadRequestException('Mot de passe actuel incorrect');
      }
      if (await bcrypt.compare(nouveauMotDePasse, user.passwordHash)) {
        throw new BadRequestException("Le nouveau mot de passe doit être différent de l'actuel");
      }

      const passwordHash = await bcrypt.hash(nouveauMotDePasse, 12);
      await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
      // Toutes les sessions existantes sont révoquées après changement de mot de passe.
      await this.prisma.refreshToken.deleteMany({ where: { userId: user.id } });
      return { success: true };
    });
  }

  // ---------------------------------------------------------------------------
  // Mot de passe oublié (code à 6 chiffres, valable 15 minutes, stocké haché)
  // ---------------------------------------------------------------------------

  async forgotPassword(email: string, host?: string) {
    const tenantId = await this.resolveTenantId(host);
    const envoiConfigure = Boolean(process.env.RESEND_API_KEY);
    if (process.env.NODE_ENV === 'production' && !envoiConfigure) {
      throw new ServiceUnavailableException(
        "La réinitialisation par e-mail est momentanément indisponible. Contactez votre distributeur.",
      );
    }

    return this.prisma.withTenant(tenantId, async () => {
      const reponse: { success: boolean; message: string; devCode?: string } = {
        success: true,
        message:
          'Si un compte actif existe avec cet e-mail, un code de réinitialisation à 6 chiffres vient de lui être envoyé. Il est valable 15 minutes.',
      };

      const user = await this.prisma.user.findFirst({
        where: {
          tenantId,
          actif: true,
          email: { equals: String(email || '').trim(), mode: 'insensitive' },
        },
      });
      if (!user) return reponse;

      const code = String(crypto.randomInt(100_000, 1_000_000));
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          resetTokenHash: hashToken(code),
          resetTokenExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });

      const envoye = await this.envoyerEmailReinitialisation(
        user.email,
        user.prenom || user.nom || '',
        code,
      );

      // En développement uniquement, le code est renvoyé pour permettre les tests
      // sans boîte mail. En production, il n'est jamais exposé par l'API.
      if (process.env.NODE_ENV !== 'production') {
        reponse.devCode = code;
        if (!envoye && !envoiConfigure) {
          this.logger.warn(
            `E-mail non configuré : code de réinitialisation de ${user.email} disponible via devCode (développement).`,
          );
        }
      }
      return reponse;
    });
  }

  async resetPassword(email: string, code: string, nouveauMotDePasse: string, host?: string) {
    const tenantId = await this.resolveTenantId(host);

    return this.prisma.withTenant(tenantId, async () => {
      const user = await this.prisma.user.findFirst({
        where: {
          tenantId,
          email: { equals: String(email || '').trim(), mode: 'insensitive' },
        },
      });
      if (
        !user ||
        !user.actif ||
        !user.resetTokenHash ||
        !user.resetTokenExpiresAt ||
        user.resetTokenExpiresAt.getTime() < Date.now() ||
        !memeHash(user.resetTokenHash, hashToken(String(code || '').trim()))
      ) {
        throw new BadRequestException('Code de réinitialisation invalide ou expiré');
      }

      const passwordHash = await bcrypt.hash(nouveauMotDePasse, 12);
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          resetTokenHash: null,
          resetTokenExpiresAt: null,
        },
      });
      await this.prisma.refreshToken.deleteMany({ where: { userId: user.id } });
      return { success: true };
    });
  }

  private async envoyerEmailReinitialisation(
    email: string,
    prenom: string,
    code: string,
  ): Promise<boolean> {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      this.logger.warn(
        "RESEND_API_KEY absent : l'envoi de l'e-mail de réinitialisation est désactivé.",
      );
      return false;
    }
    const from = process.env.RESET_EMAIL_FROM || EMAIL_REINITIALISATION;
    const echapper = (v: string) =>
      v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const html = `
      <div style="font-family:Segoe UI,Arial,sans-serif;color:#1f2937;line-height:1.6">
        <p>Bonjour ${echapper(prenom || '')},</p>
        <p>Vous avez demandé la réinitialisation de votre mot de passe Chams Entreprise Groups.</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:20px 0">${code}</p>
        <p>Ce code est valable pendant 15 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.</p>
      </div>`;

    try {
      const reponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [email],
          subject: 'Réinitialisation de votre mot de passe',
          html,
        }),
        signal: AbortSignal.timeout ? AbortSignal.timeout(10_000) : undefined,
      });
      if (!reponse.ok) {
        const detail = await reponse.text().catch(() => '');
        this.logger.error(
          `Échec de l'envoi de l'e-mail de réinitialisation (${reponse.status}) ${detail.slice(0, 200)}`,
        );
        return false;
      }
      return true;
    } catch (err) {
      this.logger.error(
        `Erreur d'envoi de l'e-mail de réinitialisation : ${err instanceof Error ? err.message : err}`,
      );
      return false;
    }
  }

  async logout(token: string) {
    await this.prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
}
