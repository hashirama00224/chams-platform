import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { presenterProduit } from '../../common/utils/produit-image.util';

@Injectable()
export class SyncService {
  constructor(private prisma: PrismaService) {}

  async pull(tenantId: string, since?: string) {
    const sinceDate = since ? new Date(since) : new Date(0);

    const [clients, produits, commandes] = await Promise.all([
      this.prisma.client.findMany({
        where: { tenantId, updatedAt: { gt: sinceDate } },
      }),
      this.prisma.produit.findMany({
        where: { tenantId, updatedAt: { gt: sinceDate } },
      }),
      this.prisma.commande.findMany({
        where: { tenantId, updatedAt: { gt: sinceDate } },
        include: { lignes: true },
      }),
    ]);

    return {
      clients,
      produits: produits.map((produit) => presenterProduit(produit)),
      commandes,
      timestamp: new Date().toISOString(),
    };
  }

  async push(tenantId: string, operations: any[], utilisateurId?: string) {
    const results = [];

    for (const op of operations) {
      try {
        // Vérifier si l'opération a déjà été appliquée (déduplication)
        const existing = await this.prisma.syncOperation.findUnique({
          where: { operationId: op.operationId },
        });

        if (existing) {
          results.push({ operationId: op.operationId, statut: 'DEJA_APPLIQUEE' });
          continue;
        }

        // Enregistrer l'opération
        await this.prisma.syncOperation.create({
          data: {
            tenantId,
            deviceId: op.deviceId || 'unknown',
            operationId: op.operationId,
            type: op.type,
            entite: op.entite,
            payload: op.payload,
            statut: 'EN_COURS',
          },
        });

        // Appliquer l'opération selon le type d'entité
        let applyResult = { success: true };
        try {
          applyResult = await this.applyOperation(tenantId, op, utilisateurId);
        } catch (applyErr) {
          await this.prisma.syncOperation.update({
            where: { operationId: op.operationId },
            data: { statut: 'ECHOUEE' },
          });
          results.push({ operationId: op.operationId, statut: 'ECHOUEE', erreur: applyErr.message });
          continue;
        }

        // Marquer comme appliquée
        await this.prisma.syncOperation.update({
          where: { operationId: op.operationId },
          data: { statut: 'APPLIQUEE', appliedAt: new Date() },
        });

        results.push({ operationId: op.operationId, statut: 'APPLIQUEE', result: applyResult });
      } catch (err) {
        results.push({ operationId: op.operationId, statut: 'ECHOUEE', erreur: err.message });
      }
    }

    return { results };
  }

  private async applyOperation(tenantId: string, op: any, utilisateurId?: string): Promise<any> {
    const { type, entite, payload } = op;

    switch (entite) {
      case 'commande': {
        if (type === 'CREATE') {
          // Créer la commande côté serveur
          const commande = await this.prisma.commande.create({
            data: {
              tenantId,
              num: payload.num || `CMD-${Date.now()}`,
              clientId: payload.clientId,
              clientNom: payload.clientNom || '',
              date: payload.date ? new Date(payload.date) : new Date(),
              subtotal: payload.subtotal || 0,
              remise: payload.remise || 0,
              total: payload.total || 0,
              statut: 'EN_ATTENTE_VALIDATION',
              paiementStatut: payload.paiementStatut || 'NON_PAYE',
              montantPaye: payload.montantPaye || 0,
              notes: payload.notes || null,
              lignes: {
                create: (payload.lignes || []).map((l: any) => ({
                  produitId: l.produitId,
                  produitNom: l.produitNom,
                  qte: l.qte,
                  prixUnit: l.prixUnit,
                  prixAchat: l.prixAchat || 0,
                })),
              },
            },
          });

          // Réserver le stock
          for (const ligne of payload.lignes || []) {
            await this.prisma.produit.update({
              where: { id: ligne.produitId },
              data: { stockReserve: { increment: ligne.qte } },
            });
          }

          return { commandeId: commande.id, num: commande.num };
        }
        break;
      }

      case 'client': {
        if (type === 'CREATE') {
          const client = await this.prisma.client.create({
            data: {
              tenantId,
              nom: payload.nom,
              type: payload.type || 'Autre',
              quartier: payload.quartier || null,
              commune: payload.commune || null,
              tel: payload.tel || null,
              responsable: payload.responsable || null,
              adresse: payload.adresse || null,
              notes: payload.notes || null,
              remise: payload.remise || 0,
              delaiPaiement: payload.delaiPaiement || 0,
            },
          });
          return { clientId: client.id };
        }
        if (type === 'UPDATE') {
          await this.prisma.client.update({
            where: { id: payload.id },
            data: payload.data,
          });
          return { updated: true };
        }
        break;
      }

      case 'paiement': {
        if (type === 'CREATE') {
          const paiement = await this.prisma.paiement.create({
            data: {
              tenantId,
              commandeId: payload.commandeId || null,
              clientId: payload.clientId || null,
              montant: payload.montant,
              mode: payload.mode || 'ESPECES',
              reference: payload.reference || null,
              date: payload.date ? new Date(payload.date) : new Date(),
            },
          });

          // Mettre à jour le montant payé de la commande
          if (payload.commandeId) {
            const commande = await this.prisma.commande.findUnique({ where: { id: payload.commandeId } });
            if (commande) {
              const nouveauMontant = commande.montantPaye + payload.montant;
              await this.prisma.commande.update({
                where: { id: payload.commandeId },
                data: {
                  montantPaye: nouveauMontant,
                  paiementStatut: nouveauMontant >= commande.total ? 'PAYE_COMPTANT' : 'PARTIELLEMENT_PAYE',
                },
              });
            }
          }

          return { paiementId: paiement.id };
        }
        break;
      }

      default:
        // Pour les autres entités, enregistrer l'opération sans l'appliquer
        return { applied: false, reason: `Type d'entité non géré: ${entite}` };
    }

    return { applied: false };
  }
}
