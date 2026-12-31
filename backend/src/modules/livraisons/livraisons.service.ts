import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CommandesService } from '../commandes/commandes.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';
import { getPrefixe, prochainNumero } from '../../common/utils/numerotation.util';
import { transitionCommandeAutorisee } from '../../common/utils/statuts-commande.util';
import { CreateLivraisonDto } from './dto/livraison.dto';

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
    const pageSure = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
    const limiteSure = Number.isFinite(limit) && limit > 0 ? Math.min(100, Math.floor(limit)) : 50;
    const skip = (pageSure - 1) * limiteSure;
    // Un livreur ne voit que ses tournées (et celles non encore assignées)
    const where = livreurId
      ? { tenantId, OR: [{ livreurId }, { livreurId: null }] }
      : { tenantId };
    const [data, total] = await Promise.all([
      this.prisma.livraison.findMany({
        where,
        skip,
        take: limiteSure,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: { livreur: { select: { id: true, nom: true, prenom: true } } },
      }),
      this.prisma.livraison.count({ where }),
    ]);
    return {
      data: convertDecimalArray(
        data.map((livraison) => ({
          ...livraison,
          nbCommandes: Array.isArray(livraison.cmdIds) ? livraison.cmdIds.length : 0,
        })),
      ),
      meta: { page: pageSure, limit: limiteSure, total },
    };
  }

  /**
   * Crée une tournée fiable :
   * - au moins une commande, toutes du tenant, ni annulées ni livrées, et absentes d'une autre
   *   tournée active (PLANIFIEE / EN_COURS) ;
   * - total recalculé côté serveur à partir des commandes (le total envoyé n'est pas cru) ;
   * - numéro séquentiel non réutilisable même après suppression, protégé des créations simultanées ;
   * - les commandes passent au statut EXPEDIEE avec historique et incrément de version.
   */
  async create(tenantId: string, data: CreateLivraisonDto, utilisateurId?: string) {
    const cmdIds = [
      ...new Set((data.cmdIds || []).map((v) => String(v || '').trim()).filter(Boolean)),
    ];
    if (cmdIds.length === 0) {
      throw new BadRequestException('Sélectionnez au moins une commande à livrer.');
    }

    const statut = normaliserStatutLivraison(data.statut);
    if (statut !== 'PLANIFIEE' && statut !== 'EN_COURS') {
      throw new BadRequestException(
        'Une tournée démarre au statut « Planifiée » ou « En cours ». Utilisez « Terminer » pour livrer les commandes.',
      );
    }

    const date = data.date ? new Date(data.date) : new Date();
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('Date de tournée invalide');
    }

    if (data.livreurId) {
      const livreur = await this.prisma.user.findFirst({
        where: { id: data.livreurId, tenantId },
        select: { id: true, role: true, actif: true },
      });
      if (!livreur) {
        throw new BadRequestException('Livreur introuvable');
      }
      if (livreur.role !== 'LIVREUR') {
        throw new BadRequestException('L’utilisateur sélectionné n’a pas le rôle Livreur.');
      }
      if (livreur.actif === false) {
        throw new BadRequestException('Ce livreur est désactivé.');
      }
    }

    const commandes = await this.prisma.commande.findMany({
      where: { id: { in: cmdIds }, tenantId },
      select: { id: true, num: true, statut: true, total: true },
    });
    if (commandes.length !== cmdIds.length) {
      throw new BadRequestException(
        'Une ou plusieurs commandes sélectionnées sont introuvables.',
      );
    }
    for (const commande of commandes) {
      if (commande.statut === 'ANNULEE') {
        throw new BadRequestException(
          `La commande ${commande.num} est annulée et ne peut pas être livrée.`,
        );
      }
      if (commande.statut === 'LIVREE') {
        throw new BadRequestException(`La commande ${commande.num} est déjà livrée.`);
      }
      if (commande.statut === 'BROUILLON') {
        throw new BadRequestException(
          `La commande ${commande.num} est un brouillon et ne peut pas encore être expédiée.`,
        );
      }
    }

    const tourneesActives = await this.prisma.livraison.findMany({
      where: {
        tenantId,
        statut: { in: ['PLANIFIEE', 'EN_COURS'] },
        cmdIds: { hasSome: cmdIds },
      },
      select: { num: true, cmdIds: true },
    });
    if (tourneesActives.length > 0) {
      const conflits = new Map<string, string>();
      for (const tournee of tourneesActives) {
        for (const cmdId of tournee.cmdIds || []) {
          if (cmdIds.includes(cmdId) && !conflits.has(cmdId)) conflits.set(cmdId, tournee.num);
        }
      }
      const details = commandes
        .filter((commande) => conflits.has(commande.id))
        .map((commande) => `${commande.num} (tournée ${conflits.get(commande.id)})`)
        .join(', ');
      throw new BadRequestException(
        `Commande(s) déjà dans une tournée active : ${details}. Terminez la tournée existante avant d’en créer une nouvelle.`,
      );
    }

    const total = commandes.reduce((somme, commande) => somme + Number(commande.total || 0), 0);
    const commission = Math.round(Number(data.commission || 0));
    const carburant = Math.round(Number(data.carburant || 0));
    const prefixe = await getPrefixe(this.prisma, tenantId, 'prefixeLivraison', 'LIV');

    return this.prisma.$transaction(async (tx) => {
      const num = await prochainNumero(tx, 'livraison', tenantId, prefixe);
      const livraison = await tx.livraison.create({
        data: {
          tenantId,
          num,
          date,
          livreurId: data.livreurId || null,
          cmdIds,
          total,
          commission,
          carburant,
          statut,
        },
      });

      // Mettre les commandes en expédition (historique et version gérés par CommandesService).
      for (const commande of commandes) {
        if (commande.statut === 'EXPEDIEE') continue;
        await this.commandesService.updateStatut(tenantId, commande.id, 'EXPEDIEE', utilisateurId, {
          detailsExpedition: `Commande expédiée (tournée ${num})`,
        });
      }

      return { ...convertDecimalToNumber(livraison), nbCommandes: cmdIds.length };
    });
  }

  /**
   * Clôture une tournée et livre ses commandes, en une seule transaction :
   * - tournée verrouillée : refus si déjà terminée ou annulée ;
   * - chaque commande est livrée (stock physique décrémenté, réserve libérée, historique) ;
   * - les commandes annulées, déjà livrées ou supprimées entre-temps sont ignorées sans bloquer
   *   la clôture (elles ne sont évidemment pas livrées une seconde fois).
   */
  async terminer(tenantId: string, id: string, utilisateurId?: string, role?: string) {
    return this.prisma.$transaction(async (tx) => {
      const lignes = await tx.$queryRaw<
        Array<{ id: string; num: string; statut: string; livreurId: string | null; cmdIds: string[] }>
      >`
        SELECT id, num, statut, "livreurId", "cmdIds"
        FROM livraisons
        WHERE id::text = ${id} AND "tenantId"::text = ${tenantId}
        FOR UPDATE
      `;
      if (lignes.length === 0) throw new NotFoundException('Livraison non trouvée');
      const livraison = lignes[0];

      // Un livreur ne peut clôturer que sa tournée (ou une tournée non assignée)
      if (role === 'LIVREUR' && livraison.livreurId && livraison.livreurId !== utilisateurId) {
        throw new ForbiddenException('Cette tournée ne vous est pas assignée');
      }
      if (livraison.statut === 'TERMINEE') {
        throw new BadRequestException('Cette tournée est déjà terminée.');
      }
      if (livraison.statut === 'ANNULEE') {
        throw new BadRequestException('Impossible de terminer une tournée annulée.');
      }

      const cmdIds = Array.isArray(livraison.cmdIds) ? livraison.cmdIds : [];
      for (const cmdId of cmdIds) {
        const commande = await tx.commande.findFirst({
          where: { id: cmdId, tenantId },
          select: { id: true, statut: true },
        });
        if (!commande) continue;
        // Ne jamais livrer deux fois ni livrer une commande annulée / non expédiable :
        // seules les commandes dont la transition vers LIVREE est autorisée sont traitées.
        if (!transitionCommandeAutorisee(commande.statut, 'LIVREE')) continue;
        await this.commandesService.updateStatut(tenantId, cmdId, 'LIVREE', utilisateurId, {
          detailsLivraison: `Commande livrée (tournée ${livraison.num})`,
        });
      }

      await tx.livraison.update({ where: { id }, data: { statut: 'TERMINEE' } });
      const result = await tx.livraison.findUnique({ where: { id } });
      return result
        ? {
            ...convertDecimalToNumber(result),
            nbCommandes: Array.isArray(result.cmdIds) ? result.cmdIds.length : 0,
          }
        : null;
    });
  }
}
