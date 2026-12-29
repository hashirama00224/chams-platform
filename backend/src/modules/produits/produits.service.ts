import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber } from '../../common/utils/decimal.util';
import { normaliserImageProduit, presenterProduit } from '../../common/utils/produit-image.util';
import {
  SEUIL_PEREMPTION_JOURS,
  STATUTS_PEREMPTION,
  StatutPeremption,
  joursAvantPeremption,
  normaliserSeuilPeremption,
  statutPeremption,
} from '../../common/utils/peremption.util';

const TRIS_PRODUITS: Record<string, string> = {
  nom: 'nom',
  categorie: 'categorie',
  prixAchat: 'prixAchat',
  prixVente: 'prixVente',
  marge: 'marge',
  stock: 'stock',
  seuilAlerte: 'seuilAlerte',
  createdAt: 'createdAt',
};

@Injectable()
export class ProduitsService {
  constructor(private prisma: PrismaService) {}

  private construireTri(sortBy?: string, sortDir?: string) {
    const champ = TRIS_PRODUITS[String(sortBy || '')];
    if (!champ) return [{ nom: 'asc' as const }, { id: 'asc' as const }];
    const direction = String(sortDir || '').toLowerCase() === 'desc' ? 'desc' : 'asc';
    return [{ [champ]: direction }, { id: 'asc' }];
  }

  async findAll(
    tenantId: string,
    page = 1,
    limit = 50,
    search?: string,
    categorie?: string,
    sortBy?: string,
    sortDir?: string,
  ) {
    const pageSure = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
    const limiteSure = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 50;
    const skip = (pageSure - 1) * limiteSure;
    const where: any = { tenantId, actif: true };
    const terme = String(search || '').trim();
    if (terme) {
      where.OR = [
        { nom: { contains: terme, mode: 'insensitive' } },
        { ref: { contains: terme, mode: 'insensitive' } },
        { codeBarres: { contains: terme, mode: 'insensitive' } },
        { categorie: { contains: terme, mode: 'insensitive' } },
        { fournisseur: { contains: terme, mode: 'insensitive' } },
      ];
    }
    if (categorie) where.categorie = categorie;

    const [data, total] = await Promise.all([
      this.prisma.produit.findMany({
        where,
        skip,
        take: limiteSure,
        orderBy: this.construireTri(sortBy, sortDir) as any,
      }),
      this.prisma.produit.count({ where }),
    ]);

    return {
      data: data.map((produit) => convertDecimalToNumber(presenterProduit(produit))),
      meta: { page: pageSure, limit: limiteSure, total },
    };
  }

  async findOne(tenantId: string, id: string) {
    const produit = await this.prisma.produit.findFirst({ where: { id, tenantId } });
    if (!produit) throw new NotFoundException('Produit non trouvé');
    return convertDecimalToNumber(presenterProduit(produit));
  }

  /** Scan code-barres : retrouve un produit par codeBarres (ou référence en secours). */
  async findByCodeBarres(tenantId: string, code: string) {
    const valeur = String(code || '').trim();
    if (!valeur) throw new NotFoundException('Code-barres manquant');
    const produit = await this.prisma.produit.findFirst({
      where: {
        tenantId,
        actif: true,
        OR: [
          { codeBarres: { equals: valeur, mode: 'insensitive' } },
          { ref: { equals: valeur, mode: 'insensitive' } },
        ],
      },
    });
    if (!produit) throw new NotFoundException('Aucun produit trouvé pour ce code-barres');
    return convertDecimalToNumber(presenterProduit(produit));
  }

  async create(tenantId: string, data: any, utilisateurId?: string) {
    const payload = this.preparerCreation(data);
    payload.imageUrl = normaliserImageProduit(data.imageUrl);
    return this.prisma.$transaction(async (tx) => {
      const produit = await tx.produit.create({ data: { ...payload, tenantId } });
      // Stock initial tracé : l'historique part du premier mouvement.
      if (produit.stock > 0) {
        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId: produit.id,
            type: 'ENTREE',
            quantite: produit.stock,
            motif: 'Stock initial (création produit)',
            reference: produit.id,
            utilisateurId,
          },
        });
      }
      return convertDecimalToNumber(presenterProduit(produit));
    });
  }

  async update(tenantId: string, id: string, data: any, utilisateurId?: string) {
    const existing = await this.prisma.produit.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Produit non trouvé');
    const payload = this.nettoyerMiseAJour(data);
    const differenceStock =
      payload.stock !== undefined && payload.stock !== existing.stock
        ? payload.stock - existing.stock
        : 0;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.produit.update({ where: { id }, data: payload });
      // Toute variation de stock saisie dans la fiche produit est historisée.
      if (differenceStock !== 0) {
        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId: id,
            type: 'AJUSTEMENT',
            quantite: differenceStock,
            motif: 'Modification fiche produit',
            reference: id,
            utilisateurId,
          },
        });
      }
      return convertDecimalToNumber(presenterProduit(updated));
    });
  }

  /**
   * Complète les champs obligatoires du schéma Prisma (colonnes non null)
   * pour qu'un produit puisse être créé même si le client n'envoie que
   * le nom, les prix et le stock.
   */
  private preparerCreation(data: any) {
    const prixAchat = this.nombre(data.prixAchat, this.nombre(data.prixAchatHT, 0));
    const prixVente = this.nombre(data.prixVente, this.nombre(data.prixVenteHT, 0));
    const datePeremption = this.dateOuNull(data.datePeremption);
    return {
      ...data,
      nom: String(data.nom || '').trim() || 'Produit sans nom',
      categorie: String(data.categorie || '').trim() || 'Autre',
      prixAchat,
      prixAchatHT: this.nombre(data.prixAchatHT, prixAchat),
      prixAchatFacture: this.nombre(data.prixAchatFacture, prixAchat),
      prixVente,
      prixVenteHT: this.nombre(data.prixVenteHT, prixVente),
      prixGros:
        data.prixGros === null || data.prixGros === undefined || data.prixGros === ''
          ? null
          : this.nombre(data.prixGros, 0),
      marge: this.nombre(
        data.marge,
        prixVente > 0 ? ((prixVente - prixAchat) / prixVente) * 100 : 0,
      ),
      stock: this.entier(data.stock, 0),
      stockReserve: this.entier(data.stockReserve, 0),
      seuilAlerte: this.entier(data.seuilAlerte, 5),
      stockMin: this.entier(data.stockMin, 0),
      stockMax: this.entier(data.stockMax, 0),
      datePeremption,
      numeroLot: String(data.numeroLot || '').trim() || null,
      actif: data.actif !== false,
    };
  }

  /** Ne transmet que les champs réellement fournis lors d'une modification. */
  private nettoyerMiseAJour(data: any) {
    const payload: any = {};
    const champsTexte = ['nom', 'categorie', 'ref', 'codeBarres', 'fournisseur', 'unite', 'numeroLot'];
    for (const champ of champsTexte) {
      if (data[champ] !== undefined) {
        const valeur = String(data[champ] ?? '').trim();
        // Les champs obligatoires ne doivent jamais devenir vides
        if (champ === 'nom') payload.nom = valeur || 'Produit sans nom';
        else if (champ === 'categorie') payload.categorie = valeur || 'Autre';
        else payload[champ] = valeur || null;
      }
    }
    const champsNombre = [
      'prixAchat', 'prixAchatHT', 'prixAchatFacture', 'prixVente',
      'prixVenteHT', 'prixGros', 'marge',
    ];
    for (const champ of champsNombre) {
      if (data[champ] !== undefined) {
        payload[champ] =
          data[champ] === null || data[champ] === ''
            ? champ === 'prixGros' ? null : 0
            : this.nombre(data[champ], 0);
      }
    }
    for (const champ of ['stock', 'stockReserve', 'seuilAlerte', 'stockMin', 'stockMax']) {
      if (data[champ] !== undefined) payload[champ] = this.entier(data[champ], 0);
    }
    for (const champ of ['tvaAchat', 'airsi', 'tvaVente', 'actif']) {
      if (data[champ] !== undefined) payload[champ] = Boolean(data[champ]);
    }
    if (data.datePeremption !== undefined) {
      payload.datePeremption = this.dateOuNull(data.datePeremption);
    }
    if (data.imageUrl !== undefined) {
      payload.imageUrl = normaliserImageProduit(data.imageUrl);
    }
    return payload;
  }

  private nombre(valeur: any, defaut: number) {
    if (valeur === null || valeur === undefined || valeur === '') return defaut;
    const n = Number(valeur);
    return Number.isFinite(n) ? n : defaut;
  }

  private entier(valeur: any, defaut: number) {
    const n = Number(valeur);
    return Number.isFinite(n) ? Math.trunc(n) : defaut;
  }

  private dateOuNull(valeur: any) {
    if (!valeur) return null;
    const d = new Date(valeur);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  async remove(tenantId: string, id: string) {
    const existing = await this.prisma.produit.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Produit non trouvé');
    const produit = await this.prisma.produit.update({ where: { id }, data: { actif: false } });
    return convertDecimalToNumber(presenterProduit(produit));
  }

  async getAlertes(tenantId: string) {
    const produits = await this.prisma.produit.findMany({
      where: { tenantId, actif: true },
      select: {
        id: true,
        nom: true,
        categorie: true,
        stock: true,
        stockReserve: true,
        seuilAlerte: true,
        numeroLot: true,
        datePeremption: true,
        prixAchat: true,
        unite: true,
        fournisseur: true,
      },
    });

    const ruptures = produits.filter((p) => p.stock - p.stockReserve <= 0);
    const faibles = produits.filter((p) => p.stock - p.stockReserve > 0 && p.stock - p.stockReserve <= p.seuilAlerte);

    // Péremption : on n'alerte que sur les produits encore en stock.
    const maintenant = new Date();
    const avecDate = produits
      .filter((p) => p.stock > 0 && p.datePeremption)
      .map((p) => ({
        id: p.id,
        nom: p.nom,
        categorie: p.categorie,
        stock: p.stock,
        stockReserve: p.stockReserve,
        seuilAlerte: p.seuilAlerte,
        numeroLot: p.numeroLot || null,
        datePeremption: p.datePeremption,
        prixAchat: Number(p.prixAchat || 0),
        unite: p.unite || null,
        fournisseur: p.fournisseur || null,
        joursAvantPeremption: joursAvantPeremption(p.datePeremption, maintenant),
        statutPeremption: statutPeremption(p.datePeremption, SEUIL_PEREMPTION_JOURS, maintenant),
      }));
    const perimes = avecDate
      .filter((p) => p.statutPeremption === 'PERIME')
      .sort((a, b) => (a.joursAvantPeremption ?? 0) - (b.joursAvantPeremption ?? 0));
    const bientotPerimes = avecDate
      .filter((p) => p.statutPeremption === 'PROCHE')
      .sort((a, b) => (a.joursAvantPeremption ?? 0) - (b.joursAvantPeremption ?? 0));

    return {
      ruptures,
      faibles,
      perimes,
      bientotPerimes,
      total: ruptures.length + faibles.length,
      totalPeremption: perimes.length + bientotPerimes.length,
      seuilPeremptionJours: SEUIL_PEREMPTION_JOURS,
    };
  }

  /**
   * Écran « Péremption » : état des lots et dates de péremption des produits
   * actifs, avec filtres (statut, recherche), pagination et statistiques
   * calculées sur l'ensemble du catalogue (indépendamment des filtres).
   */
  async getPeremption(
    tenantId: string,
    query: { statut?: string; search?: string; jours?: number; page?: number; limit?: number } = {},
  ) {
    const seuilJours = normaliserSeuilPeremption(query.jours);
    const maintenant = new Date();
    const produits = await this.prisma.produit.findMany({
      where: { tenantId, actif: true },
      select: {
        id: true,
        nom: true,
        categorie: true,
        ref: true,
        codeBarres: true,
        stock: true,
        stockReserve: true,
        unite: true,
        fournisseur: true,
        prixAchat: true,
        numeroLot: true,
        datePeremption: true,
      },
    });

    const tous = produits.map((p) => {
      const prixAchat = Number(p.prixAchat || 0);
      return {
        id: p.id,
        nom: p.nom,
        categorie: p.categorie,
        ref: p.ref,
        codeBarres: p.codeBarres,
        numeroLot: p.numeroLot || null,
        datePeremption: p.datePeremption ? p.datePeremption.toISOString() : null,
        joursAvantPeremption: joursAvantPeremption(p.datePeremption, maintenant),
        statutPeremption: statutPeremption(p.datePeremption, seuilJours, maintenant),
        stock: p.stock,
        stockReserve: p.stockReserve,
        unite: p.unite || null,
        fournisseur: p.fournisseur || null,
        prixAchat,
        valeurStock: Math.round(prixAchat * p.stock * 100) / 100,
      };
    });

    const stats = {
      total: tous.length,
      perimes: 0,
      proches: 0,
      ok: 0,
      sansDate: 0,
      valeurPerimee: 0,
      valeurProche: 0,
      valeurTotale: 0,
      seuilJours,
    };
    for (const p of tous) {
      stats.valeurTotale += p.valeurStock;
      if (p.statutPeremption === 'PERIME') {
        stats.perimes += 1;
        stats.valeurPerimee += p.valeurStock;
      } else if (p.statutPeremption === 'PROCHE') {
        stats.proches += 1;
        stats.valeurProche += p.valeurStock;
      } else if (p.statutPeremption === 'OK') {
        stats.ok += 1;
      } else {
        stats.sansDate += 1;
      }
    }
    stats.valeurPerimee = Math.round(stats.valeurPerimee * 100) / 100;
    stats.valeurProche = Math.round(stats.valeurProche * 100) / 100;
    stats.valeurTotale = Math.round(stats.valeurTotale * 100) / 100;

    const statutFiltre = String(query.statut || '').trim().toUpperCase() as StatutPeremption;
    const terme = String(query.search || '').trim().toLowerCase();
    const filtres = tous
      .filter((p) => {
        if (STATUTS_PEREMPTION.includes(statutFiltre) && p.statutPeremption !== statutFiltre) return false;
        if (!terme) return true;
        return [p.nom, p.categorie, p.ref, p.numeroLot, p.fournisseur, p.codeBarres].some((champ) =>
          String(champ || '').toLowerCase().includes(terme),
        );
      })
      // Les dates les plus urgentes d'abord, produits sans date en dernier.
      .sort((a, b) => {
        const da = a.datePeremption ? new Date(a.datePeremption).getTime() : Number.POSITIVE_INFINITY;
        const db = b.datePeremption ? new Date(b.datePeremption).getTime() : Number.POSITIVE_INFINITY;
        if (da !== db) return da - db;
        return a.nom.localeCompare(b.nom, 'fr');
      });

    const limite =
      Number.isFinite(query.limit) && (query.limit as number) > 0
        ? Math.min(200, Math.floor(query.limit as number))
        : 20;
    const page =
      Number.isFinite(query.page) && (query.page as number) > 0 ? Math.floor(query.page as number) : 1;
    const total = filtres.length;
    const data = filtres.slice((page - 1) * limite, page * limite);

    return {
      data,
      meta: { page, limit: limite, total, totalPages: Math.max(1, Math.ceil(total / limite)) },
      stats,
    };
  }

  async updateStock(tenantId: string, produitId: string, quantite: number, type: string, motif?: string, utilisateurId?: string) {
    const produit = await this.prisma.produit.findFirst({ where: { id: produitId, tenantId } });
    if (!produit) throw new NotFoundException('Produit non trouvé');

    const nouveauStock = produit.stock + quantite;
    if (nouveauStock < 0) {
      throw new BadRequestException(
        `Stock insuffisant pour ${produit.nom} : stock actuel ${produit.stock}, retrait demandé ${Math.abs(quantite)}`,
      );
    }

    await this.prisma.$transaction([
      this.prisma.produit.update({
        where: { id: produitId },
        data: { stock: nouveauStock },
      }),
      this.prisma.mouvementStock.create({
        data: {
          tenantId,
          produitId,
          type: type as any,
          quantite,
          motif,
          utilisateurId,
        },
      }),
    ]);

    const updated = await this.prisma.produit.findUnique({ where: { id: produitId } });
    return updated ? convertDecimalToNumber(presenterProduit(updated)) : null;
  }
}
