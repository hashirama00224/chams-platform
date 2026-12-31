import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber } from '../../common/utils/decimal.util';
import { CreatePaiementDto } from './dto/create-paiement.dto';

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
}
