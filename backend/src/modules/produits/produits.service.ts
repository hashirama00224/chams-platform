import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber } from '../../common/utils/decimal.util';
import { normaliserImageProduit, presenterProduit } from '../../common/utils/produit-image.util';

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
      select: { id: true, nom: true, categorie: true, stock: true, stockReserve: true, seuilAlerte: true },
    });

    const ruptures = produits.filter((p) => p.stock - p.stockReserve <= 0);
    const faibles = produits.filter((p) => p.stock - p.stockReserve > 0 && p.stock - p.stockReserve <= p.seuilAlerte);

    return { ruptures, faibles, total: ruptures.length + faibles.length };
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
