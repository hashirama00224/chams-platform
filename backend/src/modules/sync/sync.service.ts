import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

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
      produits,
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
            statut: 'APPLIQUEE',
            appliedAt: new Date(),
          },
        });

        results.push({ operationId: op.operationId, statut: 'APPLIQUEE' });
      } catch (err) {
        results.push({ operationId: op.operationId, statut: 'ECHOUEE', erreur: err.message });
      }
    }

    return { results };
  }
}
