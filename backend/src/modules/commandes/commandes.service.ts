import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';
import { getPrefixe } from '../../common/utils/numerotation.util';

@Injectable()
export class CommandesService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, page = 1, limit = 50, statut?: string, clientId?: string) {
    const skip = (page - 1) * limit;
    const where: any = { tenantId };
    if (statut) where.statut = statut;
    if (clientId) where.clientId = clientId;

    const [data, total] = await Promise.all([
      this.prisma.commande.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { lignes: true },
      }),
      this.prisma.commande.count({ where }),
    ]);

    return { data: convertDecimalArray(data), meta: { page, limit, total } };
  }

  async findOne(tenantId: string, id: string) {
    const commande = await this.prisma.commande.findFirst({
      where: { id, tenantId },
      include: { lignes: { include: { produit: true } }, paiements: true, historique: true },
    });
    if (!commande) throw new NotFoundException('Commande non trouvée');
    return convertDecimalToNumber(commande);
  }

  async create(tenantId: string, data: any, utilisateurId?: string) {
    const { lignes, ...commandeData } = data;

    // Vérifier le stock et réserver
    for (const ligne of lignes) {
      const produit = await this.prisma.produit.findFirst({
        where: { id: ligne.produitId, tenantId },
      });
      if (!produit) throw new NotFoundException(`Produit ${ligne.produitId} non trouvé`);

      const stockDispo = produit.stock - produit.stockReserve;
      if (stockDispo < ligne.qte) {
        throw new BadRequestException(
          `Stock insuffisant pour ${produit.nom} (disponible: ${stockDispo}, demandé: ${ligne.qte})`,
        );
      }
    }

    // Créer la commande et réserver le stock dans une transaction
    const prefixe = await getPrefixe(this.prisma, tenantId, 'prefixeCommande', 'CMD');

    return this.prisma.$transaction(async (tx) => {
      const commande = await tx.commande.create({
        data: {
          ...commandeData,
          tenantId,
          num: `${prefixe}-${String(await tx.commande.count({ where: { tenantId } }) + 1).padStart(3, '0')}`,
          lignes: {
            create: lignes.map((l: any) => ({
              produitId: l.produitId,
              produitNom: l.produitNom,
              qte: l.qte,
              prixUnit: l.prixUnit,
              prixAchat: l.prixAchat,
              typePrix: l.typePrix,
            })),
          },
        },
        include: { lignes: true },
      });

      // Réserver le stock
      for (const ligne of lignes) {
        await tx.produit.update({
          where: { id: ligne.produitId },
          data: { stockReserve: { increment: ligne.qte } },
        });

        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId: ligne.produitId,
            type: 'RESERVATION',
            quantite: ligne.qte,
            reference: commande.num,
            utilisateurId,
          },
        });
      }

      // Mettre à jour le client
      if (commandeData.clientId) {
        await tx.client.update({
          where: { id: commandeData.clientId },
          data: {
            lastPurchase: commandeData.date ? new Date(commandeData.date) : new Date(),
            caTotal: { increment: commandeData.total },
          },
        });
      }

      // Historique
      await tx.historiqueCommande.create({
        data: {
          commandeId: commande.id,
          action: 'CREATION',
          details: `Commande créée avec ${lignes.length} produit(s)`,
          utilisateurId,
        },
      });

      return convertDecimalToNumber(commande);
    });
  }

  async updateStatut(tenantId: string, id: string, statut: string, utilisateurId?: string) {
    const commande = await this.prisma.commande.findFirst({ where: { id, tenantId }, include: { lignes: true } });
    if (!commande) throw new NotFoundException('Commande non trouvée');

    const ancienStatut = commande.statut;

    // Si annulation, libérer le stock réservé
    if (statut === 'ANNULEE' && commande.statut !== 'ANNULEE') {
      await this.prisma.$transaction(async (tx) => {
        for (const ligne of commande.lignes) {
          await tx.produit.update({
            where: { id: ligne.produitId },
            data: { stockReserve: { decrement: ligne.qte } },
          });
          await tx.mouvementStock.create({
            data: {
              tenantId,
              produitId: ligne.produitId,
              type: 'LIBERATION',
              quantite: ligne.qte,
              reference: commande.num,
              utilisateurId,
            },
          });
        }

        await tx.commande.update({ where: { id }, data: { statut: statut as any, version: { increment: 1 } } });

        await tx.historiqueCommande.create({
          data: {
            commandeId: id,
            action: 'ANNULATION',
            details: `Statut changé de ${ancienStatut} à ${statut}`,
            utilisateurId,
          },
        });
      });
    } else if (statut === 'LIVREE' && commande.statut !== 'LIVREE') {
      // Si livraison, décrémenter le stock physique et libérer la réserve
      await this.prisma.$transaction(async (tx) => {
        for (const ligne of commande.lignes) {
          await tx.produit.update({
            where: { id: ligne.produitId },
            data: {
              stock: { decrement: ligne.qte },
              stockReserve: { decrement: ligne.qte },
            },
          });
          await tx.mouvementStock.create({
            data: {
              tenantId,
              produitId: ligne.produitId,
              type: 'SORTIE',
              quantite: ligne.qte,
              reference: commande.num,
              utilisateurId,
            },
          });
        }

        await tx.commande.update({ where: { id }, data: { statut: statut as any, version: { increment: 1 } } });

        await tx.historiqueCommande.create({
          data: {
            commandeId: id,
            action: 'LIVRAISON',
            details: `Commande livrée`,
            utilisateurId,
          },
        });
      });
    } else {
      await this.prisma.commande.update({
        where: { id },
        data: { statut: statut as any, version: { increment: 1 } },
      });

      await this.prisma.historiqueCommande.create({
        data: {
          commandeId: id,
          action: 'CHANGEMENT_STATUT',
          details: `Statut changé de ${ancienStatut} à ${statut}`,
          utilisateurId,
        },
      });
    }

    const result = await this.findOne(tenantId, id);
    return result;
  }

  async updatePaiement(tenantId: string, id: string, montantPaye: number, paiementStatut: string) {
    const commande = await this.prisma.commande.findFirst({ where: { id, tenantId } });
    if (!commande) throw new NotFoundException('Commande non trouvée');

    const updated = await this.prisma.commande.update({
      where: { id },
      data: {
        montantPaye,
        paiementStatut: paiementStatut as any,
        version: { increment: 1 },
      },
    });
    return convertDecimalToNumber(updated);
  }

  async remove(tenantId: string, id: string) {
    const commande = await this.prisma.commande.findFirst({ where: { id, tenantId } });
    if (!commande) throw new NotFoundException('Commande non trouvée');

    // Libérer le stock si la commande n'est pas annulée/livrée
    if (commande.statut !== 'ANNULEE' && commande.statut !== 'LIVREE') {
      // libérer la réserve
      // (simplifié pour le MVP)
    }

    return this.prisma.commande.delete({ where: { id } });
  }
}
