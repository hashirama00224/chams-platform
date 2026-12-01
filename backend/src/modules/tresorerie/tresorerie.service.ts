import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';

@Injectable()
export class TresorerieService {
  constructor(private prisma: PrismaService) {}

  // Comptes bancaires / caisses
  async getComptes(tenantId: string) {
    const comptes = await this.prisma.compteBancaire.findMany({
      where: { tenantId, actif: true },
      orderBy: { nom: 'asc' },
    });
    return convertDecimalArray(comptes);
  }

  async createCompte(tenantId: string, data: any) {
    return this.prisma.compteBancaire.create({ data: { ...data, tenantId } });
  }

  // Mouvements
  async getMouvements(tenantId: string, compteId?: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const where: any = { tenantId };
    if (compteId) where.compteId = compteId;

    const [data, total] = await Promise.all([
      this.prisma.mouvementTresorerie.findMany({
        where,
        skip,
        take: limit,
        orderBy: { date: 'desc' },
        include: { compte: true },
      }),
      this.prisma.mouvementTresorerie.count({ where }),
    ]);

    return { data: convertDecimalArray(data), meta: { page, limit, total } };
  }

  async createMouvement(tenantId: string, data: any, utilisateurId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const mouvement = await tx.mouvementTresorerie.create({
        data: {
          tenantId,
          compteId: data.compteId,
          type: data.type,
          montant: data.montant,
          date: data.date ? new Date(data.date) : new Date(),
          libelle: data.libelle,
          reference: data.reference || null,
          utilisateurId,
        },
      });

      // Mettre à jour le solde du compte
      const delta = data.type === 'ENCAISSEMENT' ? data.montant : -data.montant;
      await tx.compteBancaire.update({
        where: { id: data.compteId },
        data: { solde: { increment: delta } },
      });

      return mouvement;
    });
  }

  // Transfert entre comptes
  async transfert(tenantId: string, data: any, utilisateurId?: string) {
    return this.prisma.$transaction(async (tx) => {
      // Sortie du compte source
      await tx.mouvementTresorerie.create({
        data: {
          tenantId,
          compteId: data.compteSourceId,
          type: 'DECAISSEMENT',
          montant: data.montant,
          date: data.date ? new Date(data.date) : new Date(),
          libelle: `Transfert vers ${data.compteDestinationNom || 'compte destination'}`,
          reference: data.reference || null,
          utilisateurId,
        },
      });

      await tx.compteBancaire.update({
        where: { id: data.compteSourceId },
        data: { solde: { decrement: data.montant } },
      });

      // Entrée du compte destination
      await tx.mouvementTresorerie.create({
        data: {
          tenantId,
          compteId: data.compteDestinationId,
          type: 'ENCAISSEMENT',
          montant: data.montant,
          date: data.date ? new Date(data.date) : new Date(),
          libelle: `Transfert depuis ${data.compteSourceNom || 'compte source'}`,
          reference: data.reference || null,
          utilisateurId,
        },
      });

      await tx.compteBancaire.update({
        where: { id: data.compteDestinationId },
        data: { solde: { increment: data.montant } },
      });

      return { success: true };
    });
  }

  // Situation de trésorerie
  async getSituation(tenantId: string) {
    const comptes = await this.prisma.compteBancaire.findMany({
      where: { tenantId, actif: true },
    });

    const totalDisponible = comptes.reduce((s, c) => s + Number(c.solde), 0);

    // Créances clients
    const commandes = await this.prisma.commande.findMany({
      where: { tenantId, statut: { not: 'ANNULEE' }, paiementStatut: { not: 'PAYE_COMPTANT' } },
    });
    const creances = commandes.reduce((s, c) => s + (Number(c.total) - Number(c.montantPaye)), 0);

    return {
      comptes,
      totalDisponible,
      creances,
      totalNet: totalDisponible + creances,
    };
  }
}
