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

  /**
   * Crée une commande client. Le client est déterminé par le JWT (jamais par le corps) ;
   * prix, remise, total et statut sont calculés côté serveur.
   */
  async create(tenantId: string, dto: { lignes: { produitId: string; qte: number }[]; notes?: string }, clientId: string, utilisateurId?: string) {
    if (!clientId) {
      throw new BadRequestException('Aucun client associé au compte');
    }

    const client = await this.prisma.client.findFirst({ where: { id: clientId, tenantId } });
    if (!client) throw new NotFoundException('Client non trouvé');

    const estGrossiste = client.type === 'GROSSISTE';
    const lignesCalculees: {
      produitId: string;
      produitNom: string;
      qte: number;
      prixUnit: number;
      prixAchat: number;
      typePrix: string;
    }[] = [];

    // Vérifier le stock et calculer les prix côté serveur
    for (const ligne of dto.lignes) {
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

      const prixUnit = estGrossiste && produit.prixGros ? Number(produit.prixGros) : Number(produit.prixVente);
      lignesCalculees.push({
        produitId: produit.id,
        produitNom: produit.nom,
        qte: ligne.qte,
        prixUnit,
        prixAchat: Number(produit.prixAchat),
        typePrix: estGrossiste && produit.prixGros ? 'GROS' : 'DETAIL',
      });
    }

    const subtotal = lignesCalculees.reduce((s, l) => s + l.qte * l.prixUnit, 0);
    const remise = Math.min(Number(client.remise || 0), subtotal);
    const total = Math.max(0, subtotal - remise);

    // Créer la commande et réserver le stock dans une transaction
    const prefixe = await getPrefixe(this.prisma, tenantId, 'prefixeCommande', 'CMD');

    return this.prisma.$transaction(async (tx) => {
      const commande = await tx.commande.create({
        data: {
          tenantId,
          num: `${prefixe}-${String((await tx.commande.count({ where: { tenantId } })) + 1).padStart(3, '0')}`,
          clientId: client.id,
          clientNom: client.nom,
          date: new Date(),
          subtotal,
          remise,
          total,
          statut: 'EN_ATTENTE_VALIDATION',
          paiementStatut: total > 0 ? 'NON_PAYE' : 'PAYE_COMPTANT',
          montantPaye: 0,
          notes: dto.notes,
          lignes: { create: lignesCalculees },
        },
        include: { lignes: true },
      });

      // Réserver le stock
      for (const ligne of lignesCalculees) {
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
      await tx.client.update({
        where: { id: client.id },
        data: {
          lastPurchase: new Date(),
          caTotal: { increment: total },
        },
      });

      // Historique
      await tx.historiqueCommande.create({
        data: {
          commandeId: commande.id,
          action: 'CREATION',
          details: `Commande créée avec ${lignesCalculees.length} produit(s)`,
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
