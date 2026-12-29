import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StatutInventaire } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber } from '../../common/utils/decimal.util';
import { CreateInventaireDto, UpdateInventaireDto } from './dto/inventaire.dto';

export const STATUTS_INVENTAIRE = ['EN_COURS', 'VALIDE', 'ANNULE'] as const;

export interface FiltresInventaires {
  page?: string | number;
  limit?: string | number;
  statut?: string;
  search?: string;
}

function calculerResume(lignes: any[]) {
  const resume = {
    nbLignes: lignes.length,
    nbComptes: 0,
    nbNonComptes: 0,
    nbEcarts: 0,
    nbSurplus: 0,
    nbManquants: 0,
    unitesSurplus: 0,
    unitesManquant: 0,
    valorisationSurplus: 0,
    valorisationManquant: 0,
    valorisationNette: 0,
  };
  for (const ligne of lignes) {
    if (ligne.stockCompte === null || ligne.stockCompte === undefined) {
      resume.nbNonComptes += 1;
      continue;
    }
    resume.nbComptes += 1;
    const ecart = Number(ligne.ecart ?? Number(ligne.stockCompte) - Number(ligne.stockTheorique || 0));
    if (!ecart) continue;
    resume.nbEcarts += 1;
    const valeur = ecart * Number(ligne.prixAchat || 0);
    if (ecart > 0) {
      resume.nbSurplus += 1;
      resume.unitesSurplus += ecart;
      resume.valorisationSurplus += valeur;
    } else {
      resume.nbManquants += 1;
      resume.unitesManquant += Math.abs(ecart);
      resume.valorisationManquant += Math.abs(valeur);
    }
  }
  resume.valorisationNette = resume.valorisationSurplus - resume.valorisationManquant;
  return resume;
}

@Injectable()
export class InventairesService {
  constructor(private prisma: PrismaService) {}

  private async chargerUtilisateurs(tenantId: string, ids: Array<string | null | undefined>) {
    const uniques = Array.from(new Set(ids.filter((v): v is string => !!v)));
    if (!uniques.length) return new Map<string, any>();
    const utilisateurs = await this.prisma.user.findMany({
      where: { tenantId, id: { in: uniques } },
      select: { id: true, nom: true, prenom: true, email: true, role: true },
    });
    return new Map(utilisateurs.map((u) => [u.id, u]));
  }

  async findAll(tenantId: string, filtres: FiltresInventaires = {}) {
    const pageBrute = Number(filtres.page);
    const page = Number.isFinite(pageBrute) && pageBrute > 0 ? Math.floor(pageBrute) : 1;
    const limitBrut = Number(filtres.limit);
    const limit = Number.isFinite(limitBrut) && limitBrut > 0 ? Math.min(Math.floor(limitBrut), 100) : 25;
    const skip = (page - 1) * limit;

    const statut = String(filtres.statut || '').trim().toUpperCase();
    if (statut && !STATUTS_INVENTAIRE.includes(statut as (typeof STATUTS_INVENTAIRE)[number])) {
      throw new BadRequestException(
        `Statut d'inventaire invalide (valeurs possibles : ${STATUTS_INVENTAIRE.join(', ')})`,
      );
    }

    const where: Prisma.InventaireWhereInput = { tenantId };
    if (statut) where.statut = statut as StatutInventaire;
    const terme = String(filtres.search || '').trim();
    if (terme) {
      where.OR = [
        { num: { contains: terme, mode: 'insensitive' } },
        { libelle: { contains: terme, mode: 'insensitive' } },
        { categorie: { contains: terme, mode: 'insensitive' } },
      ];
    }

    const [inventaires, total] = await Promise.all([
      this.prisma.inventaire.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { num: 'desc' }],
      }),
      this.prisma.inventaire.count({ where }),
    ]);

    const ids = inventaires.map((i) => i.id);
    const lignes = ids.length
      ? await this.prisma.ligneInventaire.findMany({
          where: { inventaireId: { in: ids } },
          select: { inventaireId: true, stockCompte: true, ecart: true, prixAchat: true },
        })
      : [];
    const statsParId = new Map<string, ReturnType<typeof calculerResume>>();
    for (const id of ids) {
      statsParId.set(id, {
        nbLignes: 0,
        nbComptes: 0,
        nbNonComptes: 0,
        nbEcarts: 0,
        nbSurplus: 0,
        nbManquants: 0,
        unitesSurplus: 0,
        unitesManquant: 0,
        valorisationSurplus: 0,
        valorisationManquant: 0,
        valorisationNette: 0,
      });
    }
    for (const ligne of lignes) {
      const stats = statsParId.get(ligne.inventaireId);
      if (!stats) continue;
      stats.nbLignes += 1;
      if (ligne.stockCompte === null) continue;
      stats.nbComptes += 1;
      const ecart = Number(ligne.ecart ?? 0);
      if (!ecart) continue;
      stats.nbEcarts += 1;
      const valeur = ecart * Number(ligne.prixAchat || 0);
      if (ecart > 0) stats.valorisationSurplus += valeur;
      else stats.valorisationManquant += Math.abs(valeur);
    }
    for (const stats of statsParId.values()) {
      stats.valorisationNette = stats.valorisationSurplus - stats.valorisationManquant;
    }

    const utilisateurs = await this.chargerUtilisateurs(
      tenantId,
      inventaires.flatMap((i) => [i.utilisateurId, i.valideParId]),
    );
    const data = inventaires.map((i) => ({
      ...i,
      utilisateur: i.utilisateurId ? utilisateurs.get(i.utilisateurId) || null : null,
      validePar: i.valideParId ? utilisateurs.get(i.valideParId) || null : null,
      stats: statsParId.get(i.id),
    }));

    return {
      data: convertDecimalToNumber(data),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async findOne(tenantId: string, id: string) {
    const inventaire = await this.prisma.inventaire.findFirst({
      where: { id, tenantId },
      include: {
        lignes: { orderBy: [{ categorie: 'asc' }, { produitNom: 'asc' }] },
      },
    });
    if (!inventaire) throw new NotFoundException('Inventaire introuvable');

    const utilisateurs = await this.chargerUtilisateurs(tenantId, [
      inventaire.utilisateurId,
      inventaire.valideParId,
    ]);
    const lignes = inventaire.lignes.map((l) => convertDecimalToNumber(l));
    return convertDecimalToNumber({
      ...inventaire,
      lignes,
      utilisateur: inventaire.utilisateurId ? utilisateurs.get(inventaire.utilisateurId) || null : null,
      validePar: inventaire.valideParId ? utilisateurs.get(inventaire.valideParId) || null : null,
      resume: calculerResume(lignes),
    });
  }

  /**
   * Ouvre une campagne : le stock théorique de chaque produit est figé
   * (instantané) pour que les mouvements concurrents ne faussent pas le comptage.
   */
  async create(tenantId: string, dto: CreateInventaireDto, utilisateurId?: string) {
    const categorie = (dto.categorie || '').trim() || null;
    const libelle = (dto.libelle || '').trim() || null;
    const notes = (dto.notes || '').trim() || null;

    const cree = await this.prisma.$transaction(async (tx) => {
      const produits = await tx.produit.findMany({
        where: { tenantId, actif: true, ...(categorie ? { categorie } : {}) },
        orderBy: [{ categorie: 'asc' }, { nom: 'asc' }],
        select: {
          id: true,
          nom: true,
          ref: true,
          codeBarres: true,
          categorie: true,
          unite: true,
          prixAchat: true,
          stock: true,
        },
      });
      if (!produits.length) {
        throw new BadRequestException(
          categorie
            ? `Aucun produit actif dans la catégorie « ${categorie} »`
            : 'Aucun produit actif à inventorier',
        );
      }

      // Numérotation séquentielle par établissement : INV-0001, INV-0002...
      const existants = await tx.inventaire.findMany({
        where: { tenantId, num: { startsWith: 'INV-' } },
        select: { num: true },
      });
      let max = 0;
      for (const existant of existants) {
        const n = Number.parseInt(existant.num.slice(4), 10);
        if (Number.isFinite(n) && n > max) max = n;
      }
      const num = `INV-${String(max + 1).padStart(4, '0')}`;

      return tx.inventaire.create({
        data: {
          tenantId,
          num,
          libelle,
          categorie,
          notes,
          utilisateurId: utilisateurId || null,
          lignes: {
            create: produits.map((p) => ({
              produitId: p.id,
              produitNom: p.nom,
              produitRef: p.ref,
              codeBarres: p.codeBarres,
              categorie: p.categorie,
              unite: p.unite,
              prixAchat: p.prixAchat,
              stockTheorique: p.stock,
            })),
          },
        },
      });
    });

    return this.findOne(tenantId, cree.id);
  }

  async update(tenantId: string, id: string, dto: UpdateInventaireDto) {
    const inventaire = await this.prisma.inventaire.findFirst({ where: { id, tenantId } });
    if (!inventaire) throw new NotFoundException('Inventaire introuvable');
    if (inventaire.statut !== 'EN_COURS') {
      throw new BadRequestException('Un inventaire clôturé ne peut plus être modifié');
    }
    const data: Prisma.InventaireUpdateInput = {};
    if (dto.libelle !== undefined) data.libelle = (dto.libelle || '').trim() || null;
    if (dto.notes !== undefined) data.notes = (dto.notes || '').trim() || null;
    if (Object.keys(data).length) {
      await this.prisma.inventaire.update({ where: { id }, data });
    }
    return this.findOne(tenantId, id);
  }

  async compterLigne(tenantId: string, id: string, ligneId: string, stockCompte: number | null) {
    if (stockCompte === undefined) {
      throw new BadRequestException('La quantité comptée est requise (entier positif ou null pour effacer)');
    }
    return this.prisma.$transaction(async (tx) => {
      const inventaire = await tx.inventaire.findFirst({
        where: { id, tenantId },
        select: { id: true, statut: true },
      });
      if (!inventaire) throw new NotFoundException('Inventaire introuvable');
      if (inventaire.statut !== 'EN_COURS') {
        throw new BadRequestException("Inventaire clôturé : la saisie des quantités n'est plus possible");
      }
      const ligne = await tx.ligneInventaire.findFirst({ where: { id: ligneId, inventaireId: id } });
      if (!ligne) throw new NotFoundException("Ligne d'inventaire introuvable");
      const ecart = stockCompte === null ? null : stockCompte - ligne.stockTheorique;
      const maj = await tx.ligneInventaire.update({
        where: { id: ligne.id },
        data: { stockCompte, ecart },
      });
      return convertDecimalToNumber(maj);
    });
  }

  /**
   * Clôture l'inventaire : chaque ligne comptée avec un écart est ajustée.
   * - Les lignes non comptées ne sont pas modifiées.
   * - Le stock du produit devient la quantité comptée ; le mouvement
   *   AJUSTEMENT porte l'écart entre le comptage et le stock courant.
   */
  async valider(tenantId: string, id: string, utilisateurId?: string) {
    const resultat = await this.prisma.$transaction(async (tx) => {
      const verrou = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM inventaires WHERE id = ${id} AND "tenantId" = ${tenantId} FOR UPDATE
      `;
      if (!verrou.length) throw new NotFoundException('Inventaire introuvable');

      const inventaire = await tx.inventaire.findFirst({
        where: { id, tenantId },
        include: { lignes: true },
      });
      if (!inventaire) throw new NotFoundException('Inventaire introuvable');
      if (inventaire.statut === 'VALIDE') throw new BadRequestException('Cet inventaire est déjà validé');
      if (inventaire.statut === 'ANNULE') {
        throw new BadRequestException('Impossible de valider un inventaire annulé');
      }

      const comptees = inventaire.lignes.filter((l) => l.stockCompte !== null);
      if (!comptees.length) {
        throw new BadRequestException(
          "Saisissez au moins une quantité comptée avant de valider l'inventaire",
        );
      }

      const motif = `Inventaire ${inventaire.num}${inventaire.libelle ? ` — ${inventaire.libelle}` : ''}`;
      let ajustements = 0;
      for (const ligne of comptees) {
        const stockCompte = ligne.stockCompte as number;
        const produit = await tx.produit.findFirst({
          where: { id: ligne.produitId, tenantId },
          select: { id: true, stock: true },
        });
        if (!produit) continue;
        // Le stock réel a pu évoluer depuis l'ouverture (ventes, réceptions...) :
        // l'ajustement est l'écart avec le stock courant, et le stock final est
        // exactement la quantité physiquement comptée.
        const quantiteAjustee = stockCompte - produit.stock;
        if (quantiteAjustee === 0) continue;
        await tx.produit.update({ where: { id: produit.id }, data: { stock: stockCompte } });
        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId: produit.id,
            type: 'AJUSTEMENT',
            quantite: quantiteAjustee,
            motif,
            reference: inventaire.num,
            utilisateurId: utilisateurId || null,
          },
        });
        ajustements += 1;
      }

      await tx.inventaire.update({
        where: { id },
        data: { statut: 'VALIDE', valideAt: new Date(), valideParId: utilisateurId || null },
      });
      return { ajustements };
    });

    const detail = await this.findOne(tenantId, id);
    return { ...detail, ajustements: resultat.ajustements };
  }

  async annuler(tenantId: string, id: string) {
    const inventaire = await this.prisma.inventaire.findFirst({
      where: { id, tenantId },
      select: { id: true, statut: true },
    });
    if (!inventaire) throw new NotFoundException('Inventaire introuvable');
    if (inventaire.statut === 'VALIDE') {
      throw new BadRequestException('Un inventaire validé ne peut plus être annulé');
    }
    if (inventaire.statut === 'ANNULE') throw new BadRequestException('Cet inventaire est déjà annulé');
    await this.prisma.inventaire.update({ where: { id }, data: { statut: 'ANNULE' } });
    return this.findOne(tenantId, id);
  }

  async remove(tenantId: string, id: string) {
    const inventaire = await this.prisma.inventaire.findFirst({ where: { id, tenantId } });
    if (!inventaire) throw new NotFoundException('Inventaire introuvable');
    if (inventaire.statut === 'VALIDE') {
      throw new BadRequestException(
        'Un inventaire validé ne peut pas être supprimé (il justifie des ajustements de stock)',
      );
    }
    await this.prisma.inventaire.delete({ where: { id } });
    return convertDecimalToNumber(inventaire);
  }
}
