import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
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

  async validateUser(email: string, password: string, tenantId: string) {
    const user = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId, email } },
    });

    if (!user || !user.actif) {
      throw new UnauthorizedException('Identifiants invalides');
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

  async login(email: string, password: string, tenantId: string) {
    const user = await this.validateUser(email, password, tenantId);

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
    };

    const accessToken = this.jwtService.sign(payload, { expiresIn: '15m' });
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    // Stocker le refresh token
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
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
  }

  async register(data: {
    tenantId: string;
    email: string;
    password: string;
    nom: string;
    prenom: string;
  }) {
    const existing = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId: data.tenantId, email: data.email } },
    });

    if (existing) {
      throw new ConflictException('Un utilisateur avec cet email existe déjà');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await this.prisma.user.create({
      data: {
        tenantId: data.tenantId,
        email: data.email,
        passwordHash,
        nom: data.nom,
        prenom: data.prenom,
        role: 'CLIENT',
      },
    });

    return {
      id: user.id,
      email: user.email,
      nom: user.nom,
      prenom: user.prenom,
      role: user.role,
    };
  }

  async refreshToken(token: string) {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });

    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token invalide ou expiré');
    }

    const user = stored.user;
    if (!user.actif) {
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
  }

  async logout(token: string) {
    await this.prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
}
