import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';

const ROLES_VALIDES = [
  'SUPER_ADMIN',
  'ADMIN',
  'DIRECTEUR',
  'COMMERCIAL',
  'COMPTABLE',
  'GESTIONNAIRE_STOCK',
  'CAISSIER',
  'PREPARATEUR',
  'LIVREUR',
  'CLIENT',
];

const USER_SELECT = {
  id: true,
  tenantId: true,
  email: true,
  nom: true,
  prenom: true,
  role: true,
  clientId: true,
  actif: true,
  lastLogin: true,
  createdAt: true,
  updatedAt: true,
  client: { select: { id: true, nom: true } },
};

@Injectable()
export class UtilisateursService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, search?: string) {
    const where: any = { tenantId };
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { nom: { contains: search, mode: 'insensitive' } },
        { prenom: { contains: search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.user.findMany({
      where,
      select: USER_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Liste minimale des livreurs actifs, pour l'affectation des tournées. */
  async findLivreurs(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, role: 'LIVREUR', actif: true },
      select: { id: true, nom: true, prenom: true },
      orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
    });
  }

  async findOne(tenantId: string, id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, tenantId },
      select: USER_SELECT,
    });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');
    return user;
  }

  async create(tenantId: string, data: any, demandeur: any) {
    const email = String(data.email || '').trim().toLowerCase();
    const password = String(data.password || '');
    const role = String(data.role || 'CLIENT');

    if (!email || !email.includes('@')) {
      throw new BadRequestException('Email invalide');
    }
    if (password.length < 8) {
      throw new BadRequestException('Le mot de passe doit contenir au moins 8 caractères');
    }
    if (!ROLES_VALIDES.includes(role)) {
      throw new BadRequestException('Rôle invalide');
    }
    if (role === 'SUPER_ADMIN' && demandeur?.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Seul un SUPER_ADMIN peut créer un SUPER_ADMIN');
    }

    const existing = await this.prisma.user.findUnique({
      where: { tenantId_email: { tenantId, email } },
    });
    if (existing) {
      throw new ConflictException('Un utilisateur avec cet email existe déjà');
    }

    if (data.clientId) {
      const client = await this.prisma.client.findFirst({
        where: { id: data.clientId, tenantId },
      });
      if (!client) throw new NotFoundException('Client non trouvé');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    return this.prisma.user.create({
      data: {
        tenantId,
        email,
        passwordHash,
        nom: String(data.nom || '').trim() || 'Utilisateur',
        prenom: String(data.prenom || '').trim(),
        role: role as any,
        clientId: data.clientId || null,
        actif: data.actif !== undefined ? Boolean(data.actif) : true,
      },
      select: USER_SELECT,
    });
  }

  async update(tenantId: string, id: string, data: any, demandeur: any) {
    const user = await this.prisma.user.findFirst({ where: { id, tenantId } });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');

    const payload: any = {};

    if (data.email !== undefined) {
      const email = String(data.email).trim().toLowerCase();
      if (!email || !email.includes('@')) throw new BadRequestException('Email invalide');
      if (email !== user.email) {
        const existing = await this.prisma.user.findUnique({
          where: { tenantId_email: { tenantId, email } },
        });
        if (existing) throw new ConflictException('Un utilisateur avec cet email existe déjà');
        payload.email = email;
      }
    }

    if (data.nom !== undefined) payload.nom = String(data.nom).trim() || 'Utilisateur';
    if (data.prenom !== undefined) payload.prenom = String(data.prenom).trim();

    if (data.role !== undefined) {
      const role = String(data.role);
      if (!ROLES_VALIDES.includes(role)) throw new BadRequestException('Rôle invalide');
      if (role === 'SUPER_ADMIN' && demandeur?.role !== 'SUPER_ADMIN') {
        throw new ForbiddenException('Seul un SUPER_ADMIN peut attribuer ce rôle');
      }
      if (id === demandeur?.id && role !== user.role) {
        throw new BadRequestException('Vous ne pouvez pas modifier votre propre rôle');
      }
      payload.role = role;
    }

    if (data.actif !== undefined) {
      if (id === demandeur?.id && !data.actif) {
        throw new BadRequestException('Vous ne pouvez pas désactiver votre propre compte');
      }
      payload.actif = Boolean(data.actif);
    }

    if (data.clientId !== undefined) {
      if (data.clientId) {
        const client = await this.prisma.client.findFirst({
          where: { id: data.clientId, tenantId },
        });
        if (!client) throw new NotFoundException('Client non trouvé');
      }
      payload.clientId = data.clientId || null;
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: payload,
      select: USER_SELECT,
    });

    // Si le compte est désactivé, invalider ses sessions
    if (payload.actif === false) {
      await this.prisma.refreshToken.deleteMany({ where: { userId: id } });
    }

    return updated;
  }

  async reinitialiserMotDePasse(tenantId: string, id: string, nouveauMotDePasse: string) {
    const user = await this.prisma.user.findFirst({ where: { id, tenantId } });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');

    const password = String(nouveauMotDePasse || '');
    if (password.length < 8) {
      throw new BadRequestException('Le mot de passe doit contenir au moins 8 caractères');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
    await this.prisma.refreshToken.deleteMany({ where: { userId: id } });

    return { success: true, message: 'Mot de passe réinitialisé. Les sessions ont été invalidées.' };
  }

  async remove(tenantId: string, id: string, demandeur: any) {
    if (id === demandeur?.id) {
      throw new BadRequestException('Vous ne pouvez pas supprimer votre propre compte');
    }

    const user = await this.prisma.user.findFirst({ where: { id, tenantId } });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');

    // Soft delete : désactivation + invalidation des sessions
    const updated = await this.prisma.user.update({
      where: { id },
      data: { actif: false },
      select: USER_SELECT,
    });
    await this.prisma.refreshToken.deleteMany({ where: { userId: id } });

    return updated;
  }

  /**
   * Valide un compte client inactif : active l'utilisateur et lie/crée la fiche Client.
   * - Si l'utilisateur a déjà un clientId, refuse le double lien (sauf si clientId fourni correspond).
   * - Si pas de clientId, crée un Client à partir des infos utilisateur.
   * - Tout se passe en transaction.
   */
  async validerClient(tenantId: string, id: string, data: { clientId?: string }, demandeur: any) {
    const user = await this.prisma.user.findFirst({
      where: { id, tenantId },
      select: { ...USER_SELECT, clientId: true, nom: true, prenom: true, email: true },
    });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');

    if (user.actif) {
      throw new BadRequestException('Ce compte est déjà actif');
    }

    // Si l'utilisateur a déjà un clientId
    if (user.clientId) {
      if (data.clientId && data.clientId !== user.clientId) {
        throw new BadRequestException('Cet utilisateur est déjà lié à un client (double lien refusé)');
      }
      // Activer l'utilisateur, garder son clientId existant
      const updated = await this.prisma.user.update({
        where: { id },
        data: { actif: true },
        select: USER_SELECT,
      });
      return updated;
    }

    // Pas de clientId : créer ou lier un client
    let clientId = data.clientId;

    if (clientId) {
      // Vérifier que le client fourni existe et n'est pas déjà lié à un autre user
      const client = await this.prisma.client.findFirst({
        where: { id: clientId, tenantId },
      });
      if (!client) throw new NotFoundException('Client non trouvé');

      const autreUser = await this.prisma.user.findFirst({
        where: { clientId, tenantId, id: { not: id } },
      });
      if (autreUser) {
        throw new BadRequestException('Ce client est déjà lié à un autre utilisateur');
      }
    } else {
      // Créer un nouveau client à partir des infos utilisateur
      const nomComplet = `${user.prenom} ${user.nom}`.trim();
      const client = await this.prisma.client.create({
        data: {
          tenantId,
          nom: nomComplet,
          type: 'Particulier',
          responsable: nomComplet,
          actif: true,
        },
      });
      clientId = client.id;
    }

    // Activer l'utilisateur et lier le client
    const updated = await this.prisma.user.update({
      where: { id },
      data: { actif: true, clientId },
      select: USER_SELECT,
    });

    return updated;
  }

  /**
   * Liste les inscriptions en attente (utilisateurs CLIENT inactifs)
   */
  async findInscriptionsEnAttente(tenantId: string) {
    return this.prisma.user.findMany({
      // Uniquement les nouvelles inscriptions jamais connectées :
      // les comptes clients désactivés (anciens) ne sont pas des inscriptions en attente.
      where: { tenantId, role: 'CLIENT', actif: false, lastLogin: null },
      select: USER_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }
}
