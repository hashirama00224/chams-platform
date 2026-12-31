import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';
import { CreatePaiementDto, MODES_PAIEMENT } from './dto/create-paiement.dto';

export interface FiltresPaiements {
  page?: string;
  limit?: string;
  search?: string;
  mode?: string;
  from?: string;
  to?: string;
}

function parserDateFiltre(valeur: string | undefined, finDeJournee: boolean): Date | null {
  const texte = String(valeur || '').trim();
  if (!texte) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(texte)) {
    const [annee, mois, jour] = texte.split('-').map(Number);
    const heure = finDeJournee ? '23:59:59.999' : '00:00:00.000';
    const date = new Date(`${texte}T${heure}Z`);
    if (
      Number.isNaN(date.getTime()) ||
      date.getUTCFullYear() !== annee ||
      date.getUTCMonth() !== mois - 1 ||
      date.getUTCDate() !== jour
    ) {
      throw new BadRequestException('Date invalide (format attendu : AAAA-MM-JJ)');
    }
    return date;
  }

  const date = new Date(texte);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Date invalide (format attendu : AAAA-MM-JJ)');
  }
  return date;
}

@Injectable()
export class PaiementsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Enregistre un paiement de manière atomique :
   * verrouillage de la commande (SELECT ... FOR UPDATE), contrôle du reste à payer,
   * mise à jour de montantPaye/paiementStatut et journalisation dans l'historique.
   */
  async create(tenantId: string, dto: CreatePaiementDto, utilisateurId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ id: string; clientId: string; total: any; montantPaye: any; num: string; statut: string }>
      >`
        SELECT id, "clientId", total, "montantPaye", num, statut
        FROM commandes
        WHERE id = ${dto.commandeId} AND "tenantId" = ${tenantId}
        FOR UPDATE
      `;

      if (rows.length === 0) {
        throw new NotFoundException('Commande non trouvée');
      }

      const commande = rows[0];
      if (commande.statut === 'ANNULEE') {
        throw new BadRequestException('Impossible d’encaisser une commande annulée');
      }

      const total = Number(commande.total);
      const montantPaye = Number(commande.montantPaye || 0);
      const reste = total - montantPaye;
      const montant = Number(dto.montant);

      if (!Number.isInteger(montant) || montant <= 0) {
        throw new BadRequestException('Le montant du paiement doit être un entier positif');
      }
      if (reste <= 0) {
        throw new BadRequestException('La commande est déjà entièrement payée');
      }
      if (montant > reste) {
        throw new BadRequestException(
          `Le montant dépasse le reste à payer (reste: ${reste} FCFA)`,
        );
      }

      const nouveauMontantPaye = montantPaye + montant;
      const paiementStatut = nouveauMontantPaye >= total ? 'PAYE_COMPTANT' : 'PARTIELLEMENT_PAYE';

      const paiement = await tx.paiement.create({
        data: {
          tenantId,
          commandeId: commande.id,
          clientId: commande.clientId,
          montant,
          mode: dto.mode as any,
          reference: dto.reference || null,
          date: new Date(),
          utilisateurId,
        },
      });

      await tx.commande.update({
        where: { id: commande.id },
        data: {
          montantPaye: nouveauMontantPaye,
          paiementStatut: paiementStatut as any,
          version: { increment: 1 },
        },
      });

      await tx.historiqueCommande.create({
        data: {
          commandeId: commande.id,
          action: 'PAIEMENT',
          details: `Paiement de ${montant} FCFA (${dto.mode}) - reste: ${reste - montant} FCFA`,
          utilisateurId,
        },
      });

      return convertDecimalToNumber(paiement);
    });
  }

  /**
   * Journal des encaissements (paginé, filtrable par recherche, mode et période).
   * Retourne le total des montants correspondant aux filtres (toutes pages confondues).
   */
  async findAll(tenantId: string, filtres: FiltresPaiements = {}) {
    const pageDemandee = Number(filtres.page);
    const page = Number.isFinite(pageDemandee) && pageDemandee > 0 ? Math.floor(pageDemandee) : 1;
    const limiteDemandee = Number(filtres.limit);
    const limit = Number.isFinite(limiteDemandee) && limiteDemandee > 0
      ? Math.min(100, Math.floor(limiteDemandee))
      : 20;

    const where: any = { tenantId };

    const mode = String(filtres.mode || '').trim().toUpperCase();
    if (mode) {
      if (!(MODES_PAIEMENT as readonly string[]).includes(mode)) {
        throw new BadRequestException('Mode de paiement invalide');
      }
      where.mode = mode;
    }

    const depuis = parserDateFiltre(filtres.from, false);
    const jusqua = parserDateFiltre(filtres.to, true);
    if (depuis || jusqua) {
      where.date = {};
      if (depuis) where.date.gte = depuis;
      if (jusqua) where.date.lte = jusqua;
      if (depuis && jusqua && depuis.getTime() > jusqua.getTime()) {
        throw new BadRequestException('La date de début doit précéder la date de fin');
      }
    }

    const terme = String(filtres.search || '').trim();
    if (terme) {
      where.OR = [
        { reference: { contains: terme, mode: 'insensitive' } },
        { commande: { is: { num: { contains: terme, mode: 'insensitive' } } } },
        { commande: { is: { clientNom: { contains: terme, mode: 'insensitive' } } } },
      ];
    }

    const [paiements, total, agregat] = await Promise.all([
      this.prisma.paiement.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: {
          commande: {
            select: {
              id: true,
              num: true,
              clientNom: true,
              total: true,
              montantPaye: true,
              paiementStatut: true,
              statut: true,
            },
          },
        },
      }),
      this.prisma.paiement.count({ where }),
      this.prisma.paiement.aggregate({ where, _sum: { montant: true } }),
    ]);

    const utilisateurIds = [
      ...new Set(paiements.map((p) => p.utilisateurId).filter((v): v is string => !!v)),
    ];
    const utilisateurs = utilisateurIds.length
      ? await this.prisma.user.findMany({
          where: { tenantId, id: { in: utilisateurIds } },
          select: { id: true, nom: true, prenom: true, email: true },
        })
      : [];
    const nomsUtilisateurs = new Map(
      utilisateurs.map((u) => [u.id, `${u.prenom || ''} ${u.nom || ''}`.trim() || u.email]),
    );

    const data = convertDecimalArray(
      paiements.map((p) => ({
        ...p,
        encaissePar: p.utilisateurId ? nomsUtilisateurs.get(p.utilisateurId) || null : null,
      })),
    );

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalMontant: Number(agregat._sum.montant || 0),
      },
    };
  }

  /**
   * Annule un encaissement (correction d'erreur) :
   * supprime le paiement, recalcule montantPaye et paiementStatut à partir des
   * paiements restants, et journalise l'opération dans l'historique de la commande.
   */
  async remove(tenantId: string, id: string, motif?: string, utilisateurId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const paiement = await tx.paiement.findFirst({ where: { id, tenantId } });
      if (!paiement) {
        throw new NotFoundException('Paiement introuvable');
      }

      if (!paiement.commandeId) {
        await tx.paiement.delete({ where: { id } });
        return { success: true, commandeId: null, montantPaye: null, paiementStatut: null };
      }

      // Verrouille la commande pour éviter toute course avec un autre encaissement.
      const rows = await tx.$queryRaw<
        Array<{ id: string; total: any; montantPaye: any; paiementStatut: string }>
      >`
        SELECT id, total, "montantPaye", "paiementStatut"
        FROM commandes
        WHERE id = ${paiement.commandeId} AND "tenantId" = ${tenantId}
        FOR UPDATE
      `;
      if (rows.length === 0) {
        throw new NotFoundException('Commande introuvable');
      }

      const commande = rows[0];
      const ancienMontant = Number(commande.montantPaye || 0);
      const total = Number(commande.total);
      const montantAnnule = Number(paiement.montant);

      await tx.paiement.delete({ where: { id } });

      const agregat = await tx.paiement.aggregate({
        where: { tenantId, commandeId: commande.id },
        _sum: { montant: true },
      });
      const sommeRestante = Number(agregat._sum.montant || 0);
      const nouveauMontant = Math.min(total, Math.max(0, Math.round(sommeRestante)));
      const statut =
        nouveauMontant >= total
          ? 'PAYE_COMPTANT'
          : nouveauMontant > 0
            ? 'PARTIELLEMENT_PAYE'
            : 'NON_PAYE';

      await tx.commande.update({
        where: { id: commande.id },
        data: {
          montantPaye: nouveauMontant,
          paiementStatut: statut as any,
          version: { increment: 1 },
        },
      });

      const motifNettoye = String(motif || '').trim().slice(0, 200);
      const details =
        `Paiement annulé : ${montantAnnule} FCFA (${paiement.mode}` +
        `${paiement.reference ? `, réf. ${paiement.reference}` : ''}) — ` +
        `montant payé ${ancienMontant} → ${nouveauMontant} FCFA (${statut})` +
        `${motifNettoye ? ` — motif : ${motifNettoye}` : ''}`;

      await tx.historiqueCommande.create({
        data: {
          commandeId: commande.id,
          action: 'ANNULATION_PAIEMENT',
          details,
          utilisateurId,
        },
      });

      return {
        success: true,
        commandeId: commande.id,
        montantAnnule,
        montantPaye: nouveauMontant,
        paiementStatut: statut,
      };
    });
  }
}
