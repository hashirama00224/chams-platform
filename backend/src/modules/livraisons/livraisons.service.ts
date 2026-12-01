import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';
import { getPrefixe } from '../../common/utils/numerotation.util';

@Injectable()
export class LivraisonsService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const where = { tenantId };
    const [data, total] = await Promise.all([
      this.prisma.livraison.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.livraison.count({ where }),
    ]);
    return { data: convertDecimalArray(data), meta: { page, limit, total } };
  }

  async create(tenantId: string, data: any, utilisateurId?: string) {
    const prefixe = await getPrefixe(this.prisma, tenantId, 'prefixeLivraison', 'LIV');
    const livraison = await this.prisma.livraison.create({
      data: {
        tenantId,
        num: `${prefixe}-${String(await this.prisma.livraison.count({ where: { tenantId } }) + 1).padStart(3, '0')}`,
        date: data.date ? new Date(data.date) : new Date(),
        livreurId: data.livreurId || null,
        cmdIds: data.cmdIds || [],
        total: data.total || 0,
        commission: data.commission || 0,
        carburant: data.carburant || 0,
        statut: data.statut || 'PLANIFIEE',
      },
    });

    // Mettre à jour les commandes en "En livraison"
    if (data.cmdIds?.length) {
      await this.prisma.commande.updateMany({
        where: { id: { in: data.cmdIds }, tenantId },
        data: { statut: 'EXPEDIEE' },
      });
    }

    return convertDecimalToNumber(livraison);
  }

  async terminer(tenantId: string, id: string, utilisateurId?: string) {
    const livraison = await this.prisma.livraison.findFirst({ where: { id, tenantId } });
    if (!livraison) throw new NotFoundException('Livraison non trouvée');

    await this.prisma.livraison.update({ where: { id }, data: { statut: 'TERMINEE' } });

    // Marquer les commandes comme livrées
    const cmdIds = (livraison.cmdIds as string[]) || [];
    if (cmdIds.length) {
      for (const cmdId of cmdIds) {
        // Utiliser le service commandes pour gérer le stock
      }
      await this.prisma.commande.updateMany({
        where: { id: { in: cmdIds }, tenantId },
        data: { statut: 'LIVREE' },
      });
    }

    const result = await this.prisma.livraison.findUnique({ where: { id } });
    return result ? convertDecimalToNumber(result) : null;
  }
}
