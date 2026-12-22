import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CommandesService } from '../commandes/commandes.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';
import { getPrefixe } from '../../common/utils/numerotation.util';

function normaliserStatutLivraison(statut?: string): 'PLANIFIEE' | 'EN_COURS' | 'TERMINEE' | 'ANNULEE' {
  const brut = String(statut || '').trim();
  const cle = brut.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s_-]+/g, '');
  const map: Record<string, 'PLANIFIEE' | 'EN_COURS' | 'TERMINEE' | 'ANNULEE'> = {
    planifiee: 'PLANIFIEE',
    encours: 'EN_COURS',
    terminee: 'TERMINEE',
    annulee: 'ANNULEE',
  };
  return map[cle] || 'PLANIFIEE';
}

@Injectable()
export class LivraisonsService {
  constructor(
    private prisma: PrismaService,
    private commandesService: CommandesService,
  ) {}

  async findAll(tenantId: string, page = 1, limit = 50, livreurId?: string) {
    const skip = (page - 1) * limit;
    // Un livreur ne voit que ses tournées (et celles non encore assignées)
    const where = livreurId
      ? { tenantId, OR: [{ livreurId }, { livreurId: null }] }
      : { tenantId };
    const [data, total] = await Promise.all([
      this.prisma.livraison.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { livreur: { select: { id: true, nom: true, prenom: true } } },
      }),
      this.prisma.livraison.count({ where }),
    ]);
    return { data: convertDecimalArray(data), meta: { page, limit, total } };
  }

  async create(tenantId: string, data: any, _utilisateurId?: string) {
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
        statut: normaliserStatutLivraison(data.statut),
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

  async terminer(tenantId: string, id: string, utilisateurId?: string, role?: string) {
    const livraison = await this.prisma.livraison.findFirst({ where: { id, tenantId } });
    if (!livraison) throw new NotFoundException('Livraison non trouvée');

    // Un livreur ne peut clôturer que sa tournée (ou une tournée non assignée)
    if (role === 'LIVREUR' && livraison.livreurId && livraison.livreurId !== utilisateurId) {
      throw new ForbiddenException('Cette tournée ne vous est pas assignée');
    }

    await this.prisma.livraison.update({ where: { id }, data: { statut: 'TERMINEE' } });

    // Marquer les commandes comme livrées (stock physique + libération réserve)
    const cmdIds = (livraison.cmdIds as string[]) || [];
    for (const cmdId of cmdIds) {
      await this.commandesService.updateStatut(tenantId, cmdId, 'LIVREE', utilisateurId);
    }

    const result = await this.prisma.livraison.findUnique({ where: { id } });
    return result ? convertDecimalToNumber(result) : null;
  }
}
