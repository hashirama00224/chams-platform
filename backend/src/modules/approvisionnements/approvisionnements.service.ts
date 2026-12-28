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
          estApprovisionnement: true,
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
      where: {
        tenantId,
        OR: [
          { estApprovisionnement: true },
          // Compatibilité avec les commandes générées avant le marqueur dédié.
          { notes: { contains: 'générée automatiquement' } },
        ],
      },
      include: { fournisseur: true, lignes: true },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
    return convertDecimalArray(achats).map((achat: any) => ({
      ...achat,
      statutReception: this.statutReception(achat.lignes || []),
    }));
  }

  private statutReception(lignes: Array<{ qte: number; qteRecue: number }>) {
    if (!lignes.length) return 'EN_ATTENTE';
    if (lignes.every((l) => l.qteRecue >= l.qte)) return 'RECEPTIONNEE';
    if (lignes.some((l) => l.qteRecue > 0)) return 'PARTIELLE';
    return 'EN_ATTENTE';
  }

  async recevoir(
    tenantId: string,
    achatId: string,
    qtes: Record<string, number>,
    utilisateurId?: string,
  ) {
    const achat = await this.prisma.achat.findFirst({
      where: { id: achatId, tenantId },
      include: { lignes: true },
    });
    if (!achat) throw new NotFoundException('Achat non trouvé');

    const plan: Array<{ ligneId: string; produitId: string; quantite: number }> = [];
    for (const ligne of achat.lignes) {
      const demandee = Number(qtes?.[ligne.produitId] ?? 0);
      if (!Number.isFinite(demandee) || demandee < 0) {
        throw new BadRequestException(`Quantité invalide pour ${ligne.produitNom}`);
      }
      const quantite = Math.floor(demandee);
      if (quantite === 0) continue;

      const restante = ligne.qte - ligne.qteRecue;
      if (restante <= 0) {
        throw new BadRequestException(`${ligne.produitNom} est déjà entièrement reçu`);
      }
      if (quantite > restante) {
        throw new BadRequestException(
          `Quantité reçue supérieure au restant pour ${ligne.produitNom} (max ${restante})`,
        );
      }
      plan.push({ ligneId: ligne.id, produitId: ligne.produitId, quantite });
    }

    if (!plan.length) throw new BadRequestException('Aucune quantité à réceptionner');

    await this.prisma.$transaction(async (tx) => {
      for (const { ligneId, produitId, quantite } of plan) {
        await tx.ligneAchat.update({
          where: { id: ligneId },
          data: { qteRecue: { increment: quantite } },
        });
        await tx.produit.update({
          where: { id: produitId },
          data: { stock: { increment: quantite } },
        });
        await tx.mouvementStock.create({
          data: {
            tenantId,
            produitId,
            type: 'ENTREE',
            quantite,
            motif: `Réception achat ${achat.id}`,
            reference: achat.id,
            utilisateurId,
          },
        });
      }
    });

    const lignes = await this.prisma.ligneAchat.findMany({ where: { achatId } });
    const totalLignes = lignes.length;
    const lignesRecues = lignes.filter((l) => l.qteRecue >= l.qte).length;
    const statut = this.statutReception(lignes);
    const quantiteRecue = plan.reduce((s, p) => s + p.quantite, 0);

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        userId: utilisateurId || null,
        action: 'RECEPTION_FOURNISSEUR',
        entite: 'Achat',
        entiteId: achatId,
        details: { quantiteRecue, lignesRecues, totalLignes, statut },
      },
    });

    return { achatId, lignesRecues, totalLignes, statut, quantiteRecue };
  }
}
