import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';

const SANS_FOURNISSEUR = 'Sans fournisseur';

@Injectable()
export class ApprovisionnementsService {
  constructor(private prisma: PrismaService) {}

  async getSuggestions(tenantId: string) {
    const [produits, fournisseurs] = await Promise.all([
      this.prisma.produit.findMany({ where: { tenantId, actif: true } }),
      this.prisma.fournisseur.findMany({ where: { tenantId, actif: true } }),
    ]);

    const fournisseursParNom = new Map(
      fournisseurs.map((f) => [f.nom.trim().toLowerCase(), f]),
    );

    const groupes = new Map<
      string,
      {
        cle: string;
        nom: string;
        fournisseurId: string | null;
        tel: string | null;
        email: string | null;
        produits: any[];
        coutTotal: number;
      }
    >();

    for (const produit of produits) {
      const disponible = produit.stock - produit.stockReserve;
      if (disponible > produit.seuilAlerte) continue;

      const cible = Math.max(produit.seuilAlerte * 2, produit.stockMin || 0, 1);
      const qteSuggeree = Math.max(1, cible - disponible);
      const prixAchat = Number(produit.prixAchat || 0);
      const nomFournisseur = (produit.fournisseur || '').trim() || SANS_FOURNISSEUR;
      const cle = nomFournisseur.toLowerCase();
      const fiche = fournisseursParNom.get(cle);

      if (!groupes.has(cle)) {
        groupes.set(cle, {
          cle,
          nom: nomFournisseur,
          fournisseurId: fiche?.id || null,
          tel: fiche?.tel || null,
          email: fiche?.email || null,
          produits: [],
          coutTotal: 0,
        });
      }

      const groupe = groupes.get(cle)!;
      groupe.produits.push({
        produitId: produit.id,
        nom: produit.nom,
        categorie: produit.categorie,
        stock: produit.stock,
        stockReserve: produit.stockReserve,
        disponible,
        seuilAlerte: produit.seuilAlerte,
        qteSuggeree,
        prixAchat,
        coutEstime: Math.round(qteSuggeree * prixAchat),
      });
      groupe.coutTotal += qteSuggeree * prixAchat;
    }

    const liste = Array.from(groupes.values())
      .map((g) => ({
        ...g,
        coutTotal: Math.round(g.coutTotal),
        nbProduits: g.produits.length,
        produits: g.produits.sort((a, b) => a.disponible - b.disponible),
      }))
      .sort((a, b) => b.coutTotal - a.coutTotal);

    return {
      fournisseurs: liste,
      resume: {
        nbProduits: liste.reduce((s, g) => s + g.nbProduits, 0),
        nbFournisseurs: liste.length,
        coutTotal: liste.reduce((s, g) => s + g.coutTotal, 0),
      },
      genereLe: new Date().toISOString(),
    };
  }

  async generer(tenantId: string, dto: any, utilisateurId?: string) {
    const commandes = Array.isArray(dto?.commandes) ? dto.commandes : [dto];
    if (!commandes.length) throw new BadRequestException('Aucune commande fournisseur fournie');

    for (const commande of commandes) {
      if (!Array.isArray(commande?.lignes) || !commande.lignes.length) {
        throw new BadRequestException('Chaque commande doit contenir au moins une ligne');
      }
      for (const ligne of commande.lignes) {
        if (!ligne.produitId || !Number(ligne.qte) || Number(ligne.qte) <= 0) {
          throw new BadRequestException('Ligne de commande invalide (produit et quantité requis)');
        }
        if (ligne.prixUnit === undefined || Number(ligne.prixUnit) < 0) {
          throw new BadRequestException('Prix unitaire invalide');
        }
      }
    }

    const produitIds: string[] = Array.from(
      new Set<string>(
        commandes.flatMap((c: any) => c.lignes.map((l: any) => String(l.produitId))),
      ),
    );
    const produits = await this.prisma.produit.findMany({
      where: { tenantId, id: { in: produitIds } },
    });
    const produitsParId = new Map(produits.map((p) => [p.id, p]));
    if (produitsParId.size !== produitIds.length) {
      throw new NotFoundException('Un ou plusieurs produits sont introuvables');
    }

    const fournisseurIds: string[] = Array.from(
      new Set<string>(
        commandes
          .map((c: any) => c.fournisseurId)
          .filter((id: any) => !!id)
          .map((id: any) => String(id)),
      ),
    );
    if (fournisseurIds.length) {
      const existants = await this.prisma.fournisseur.findMany({
        where: { tenantId, id: { in: fournisseurIds } },
        select: { id: true },
      });
      if (existants.length !== fournisseurIds.length) {
        throw new NotFoundException('Fournisseur introuvable pour ce tenant');
      }
    }

    const crees = [];
    for (const commande of commandes) {
      const lignes = commande.lignes.map((l: any) => ({
        produitId: l.produitId,
        produitNom: produitsParId.get(l.produitId)!.nom,
        qte: Math.round(Number(l.qte)),
        prixUnit: Number(l.prixUnit),
      }));
      const total = lignes.reduce((s, l) => s + l.qte * l.prixUnit, 0);

      const achat = await this.prisma.achat.create({
        data: {
          tenantId,
          date: new Date(),
          fournisseurId: commande.fournisseurId || null,
          total,
          modePaiement: 'CREDIT',
          notes:
            commande.notes ||
            'Commande fournisseur générée automatiquement (non réceptionnée)',
          lignes: { create: lignes },
        },
        include: { lignes: true, fournisseur: true },
      });
      crees.push(convertDecimalToNumber(achat));
    }

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        userId: utilisateurId || null,
        action: 'COMMANDE_FOURNISSEUR_AUTO',
        entite: 'Achat',
        entiteId: crees[0]?.id || null,
        details: {
          nbCommandes: crees.length,
          total: crees.reduce((s, a) => s + Number(a.total), 0),
        },
      },
    });

    return {
      commandes: crees,
      resume: {
        nbCommandes: crees.length,
        total: Math.round(crees.reduce((s, a) => s + Number(a.total), 0)),
      },
    };
  }

  async getCommandesGenerees(tenantId: string, limit = 20) {
    const achats = await this.prisma.achat.findMany({
      where: { tenantId, notes: { contains: 'générée automatiquement' } },
      include: { fournisseur: true, lignes: true },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
    return convertDecimalArray(achats);
  }
}
