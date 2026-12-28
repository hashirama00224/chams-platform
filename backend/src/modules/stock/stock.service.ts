import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalArray } from '../../common/utils/decimal.util';

export const TYPES_MOUVEMENT = [
  'ENTREE',
  'SORTIE',
  'AJUSTEMENT',
  'RESERVATION',
  'LIBERATION',
  'PERTE',
  'TRANSFERT',
] as const;

export interface FiltresMouvements {
  page?: string | number;
  limit?: string | number;
  produitId?: string;
  type?: string;
  debut?: string;
  fin?: string;
  search?: string;
}

@Injectable()
export class StockService {
  constructor(private prisma: PrismaService) {}

  async getMouvements(tenantId: string, filtres: FiltresMouvements = {}) {
    const pageBrute = Number(filtres.page);
    const page = Number.isFinite(pageBrute) && pageBrute > 0 ? Math.floor(pageBrute) : 1;
    const limitBrut = Number(filtres.limit);
    const limit = Number.isFinite(limitBrut) && limitBrut > 0 ? Math.min(Math.floor(limitBrut), 100) : 25;
    const skip = (page - 1) * limit;

    const type = String(filtres.type || '').trim().toUpperCase();
    if (type && !TYPES_MOUVEMENT.includes(type as (typeof TYPES_MOUVEMENT)[number])) {
      throw new BadRequestException(
        `Type de mouvement invalide (valeurs possibles : ${TYPES_MOUVEMENT.join(', ')})`,
      );
    }

    const where: any = { tenantId };
    if (filtres.produitId) where.produitId = String(filtres.produitId);
    if (type) where.type = type;

    const filtreDate: { gte?: Date; lte?: Date } = {};
    if (filtres.debut) {
      const d = new Date(filtres.debut);
      if (Number.isNaN(d.getTime())) throw new BadRequestException('Date de début invalide');
      filtreDate.gte = d;
    }
    if (filtres.fin) {
      const f = new Date(filtres.fin);
      if (Number.isNaN(f.getTime())) throw new BadRequestException('Date de fin invalide');
      f.setHours(23, 59, 59, 999);
      filtreDate.lte = f;
    }
    if (Object.keys(filtreDate).length) where.createdAt = filtreDate;

    const terme = String(filtres.search || '').trim();
    if (terme) {
      where.OR = [
        { motif: { contains: terme, mode: 'insensitive' } },
        { reference: { contains: terme, mode: 'insensitive' } },
        {
          produit: {
            is: {
              OR: [
                { nom: { contains: terme, mode: 'insensitive' } },
                { ref: { contains: terme, mode: 'insensitive' } },
                { codeBarres: { contains: terme, mode: 'insensitive' } },
              ],
            },
          },
        },
      ];
    }

    const [data, total, groupes] = await Promise.all([
      this.prisma.mouvementStock.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: {
          produit: {
            select: {
              id: true,
              nom: true,
              ref: true,
              codeBarres: true,
              categorie: true,
              unite: true,
              stock: true,
              stockReserve: true,
            },
          },
        },
      }),
      this.prisma.mouvementStock.count({ where }),
      this.prisma.mouvementStock.groupBy({
        by: ['type'],
        where,
        _count: { _all: true },
        _sum: { quantite: true },
      }),
    ]);

    // MouvementStock ne porte qu'un utilisateurId : on joint les utilisateurs
    // de l'établissement pour afficher qui a fait le mouvement.
    const utilisateurIds = Array.from(
      new Set(data.map((m) => m.utilisateurId).filter((v): v is string => !!v)),
    );
    const utilisateurs = utilisateurIds.length
      ? await this.prisma.user.findMany({
          where: { tenantId, id: { in: utilisateurIds } },
          select: { id: true, nom: true, prenom: true, email: true, role: true },
        })
      : [];
    const utilisateursParId = new Map(utilisateurs.map((u) => [u.id, u]));
    const lignes = data.map((m) => ({
      ...m,
      utilisateur: m.utilisateurId ? utilisateursParId.get(m.utilisateurId) || null : null,
    }));

    const resume: Record<string, { nb: number; quantite: number }> = {};
    for (const t of TYPES_MOUVEMENT) resume[t] = { nb: 0, quantite: 0 };
    for (const g of groupes) {
      resume[g.type] = { nb: g._count._all, quantite: g._sum.quantite || 0 };
    }

    return {
      data: convertDecimalArray(lignes),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      resume,
    };
  }
}
