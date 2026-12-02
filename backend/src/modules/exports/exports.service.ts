import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

type Cellule = string | number | null | undefined;

const ENTITES = ['clients', 'produits', 'commandes', 'achats', 'stock', 'ecritures'] as const;
export type EntiteExport = (typeof ENTITES)[number];

@Injectable()
export class ExportsService {
  constructor(private prisma: PrismaService) {}

  entitesDisponibles() {
    return [
      { id: 'clients', nom: 'Clients', description: 'Contacts, CA et dernier achat' },
      { id: 'produits', nom: 'Produits', description: 'Catalogue, prix et seuils' },
      { id: 'commandes', nom: 'Commandes', description: 'Commandes et état de paiement' },
      { id: 'achats', nom: 'Achats', description: 'Approvisionnements fournisseurs' },
      { id: 'stock', nom: 'Stock', description: 'Stock disponible et valorisation' },
      { id: 'ecritures', nom: 'Écritures comptables', description: 'Journal comptable' },
    ];
  }

  async generer(
    tenantId: string,
    entite: string,
    debut?: string,
    fin?: string,
  ): Promise<{ filename: string; contenu: string; nbLignes: number }> {
    if (!ENTITES.includes(entite as EntiteExport)) {
      throw new BadRequestException(
        `Entité inconnue (valeurs possibles : ${ENTITES.join(', ')})`,
      );
    }

    switch (entite as EntiteExport) {
      case 'clients':
        return this.clients(tenantId);
      case 'produits':
        return this.produits(tenantId);
      case 'commandes':
        return this.commandes(tenantId, debut, fin);
      case 'achats':
        return this.achats(tenantId, debut, fin);
      case 'stock':
        return this.stock(tenantId);
      case 'ecritures':
        return this.ecritures(tenantId, debut, fin);
    }
  }

  private async clients(tenantId: string) {
    const clients = await this.prisma.client.findMany({
      where: { tenantId },
      orderBy: { nom: 'asc' },
    });
    const lignes: Cellule[][] = [
      [
        'Nom',
        'Type',
        'Responsable',
        'Téléphone',
        'Quartier',
        'Commune',
        'Adresse',
        'CA total (FCFA)',
        'Dernier achat',
        'Actif',
      ],
      ...clients.map((c) => [
        c.nom,
        c.type,
        c.responsable,
        c.tel,
        c.quartier,
        c.commune,
        c.adresse,
        Number(c.caTotal),
        this.date(c.lastPurchase),
        c.actif ? 'Oui' : 'Non',
      ]),
    ];
    return this.finaliser('clients', lignes);
  }

  private async produits(tenantId: string) {
    const produits = await this.prisma.produit.findMany({
      where: { tenantId },
      orderBy: { nom: 'asc' },
    });
    const lignes: Cellule[][] = [
      [
        'Nom',
        'Catégorie',
        'Référence',
        'Code-barres',
        'Fournisseur',
        'Prix achat',
        'Prix vente',
        'Prix gros',
        'Stock',
        'Réservé',
        'Seuil alerte',
        'Unité',
        'Actif',
      ],
      ...produits.map((p) => [
        p.nom,
        p.categorie,
        p.ref,
        p.codeBarres,
        p.fournisseur,
        Number(p.prixAchat),
        Number(p.prixVente),
        p.prixGros ? Number(p.prixGros) : null,
        p.stock,
        p.stockReserve,
        p.seuilAlerte,
        p.unite,
        p.actif ? 'Oui' : 'Non',
      ]),
    ];
    return this.finaliser('produits', lignes);
  }

  private async commandes(tenantId: string, debut?: string, fin?: string) {
    const filtreDate = this.filtreDate(debut, fin);
    const commandes = await this.prisma.commande.findMany({
      where: { tenantId, ...(filtreDate ? { date: filtreDate } : {}) },
      include: { client: { select: { nom: true } } },
      orderBy: { date: 'desc' },
    });
    const lignes: Cellule[][] = [
      [
        'Numéro',
        'Date',
        'Client',
        'Statut',
        'Paiement',
        'Total (FCFA)',
        'Payé (FCFA)',
        'Reste (FCFA)',
      ],
      ...commandes.map((c) => [
        c.num,
        this.date(c.date),
        c.client?.nom || c.clientNom,
        c.statut,
        c.paiementStatut,
        Number(c.total),
        Number(c.montantPaye),
        Math.max(0, Number(c.total) - Number(c.montantPaye)),
      ]),
    ];
    return this.finaliser('commandes', lignes);
  }

  private async achats(tenantId: string, debut?: string, fin?: string) {
    const filtreDate = this.filtreDate(debut, fin);
    const achats = await this.prisma.achat.findMany({
      where: { tenantId, ...(filtreDate ? { date: filtreDate } : {}) },
      include: { fournisseur: { select: { nom: true } }, lignes: true },
      orderBy: { date: 'desc' },
    });
    const lignes: Cellule[][] = [
      ['Date', 'Fournisseur', 'Mode de paiement', 'Nb lignes', 'Nb articles', 'Total (FCFA)', 'Notes'],
      ...achats.map((a) => [
        this.date(a.date),
        a.fournisseur?.nom || '—',
        a.modePaiement,
        a.lignes.length,
        a.lignes.reduce((s, l) => s + l.qte, 0),
        Number(a.total),
        a.notes,
      ]),
    ];
    return this.finaliser('achats', lignes);
  }

  private async stock(tenantId: string) {
    const produits = await this.prisma.produit.findMany({
      where: { tenantId, actif: true },
      orderBy: { nom: 'asc' },
    });
    const lignes: Cellule[][] = [
      [
        'Produit',
        'Catégorie',
        'Stock',
        'Réservé',
        'Disponible',
        'Seuil alerte',
        'Valeur achat (FCFA)',
        'Valeur vente (FCFA)',
      ],
      ...produits.map((p) => {
        const dispo = p.stock - p.stockReserve;
        return [
          p.nom,
          p.categorie,
          p.stock,
          p.stockReserve,
          dispo,
          p.seuilAlerte,
          Math.round(dispo * Number(p.prixAchat)),
          Math.round(dispo * Number(p.prixVente)),
        ];
      }),
    ];
    return this.finaliser('stock', lignes);
  }

  private async ecritures(tenantId: string, debut?: string, fin?: string) {
    const filtreDate = this.filtreDate(debut, fin);
    const ecritures = await this.prisma.ecritureComptable.findMany({
      where: { tenantId, ...(filtreDate ? { date: filtreDate } : {}) },
      orderBy: { date: 'desc' },
    });
    const lignes: Cellule[][] = [
      ['Date', 'Journal', 'Compte', 'Libellé', 'Référence', 'Débit', 'Crédit', 'Validée'],
      ...ecritures.map((e) => [
        this.date(e.date),
        e.journal,
        e.compte,
        e.libelle,
        e.reference,
        Number(e.debit),
        Number(e.credit),
        e.validee ? 'Oui' : 'Non',
      ]),
    ];
    return this.finaliser('ecritures', lignes);
  }

  private filtreDate(debut?: string, fin?: string) {
    const filtre: { gte?: Date; lte?: Date } = {};
    if (debut) {
      const d = new Date(debut);
      if (Number.isNaN(d.getTime())) throw new BadRequestException('Date de début invalide');
      filtre.gte = d;
    }
    if (fin) {
      const f = new Date(fin);
      if (Number.isNaN(f.getTime())) throw new BadRequestException('Date de fin invalide');
      f.setHours(23, 59, 59, 999);
      filtre.lte = f;
    }
    return Object.keys(filtre).length ? filtre : null;
  }

  private date(valeur?: Date | null) {
    if (!valeur) return '';
    const d = new Date(valeur);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  }

  private echapper(valeur: Cellule) {
    const texte = valeur === null || valeur === undefined ? '' : String(valeur);
    return /[";\r\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
  }

  private finaliser(nom: string, lignes: Cellule[][]) {
    // BOM UTF-8 + séparateur point-virgule pour une ouverture directe dans Excel
    const contenu =
      '\uFEFF' + lignes.map((ligne) => ligne.map((v) => this.echapper(v)).join(';')).join('\r\n');
    return {
      filename: `${nom}-${new Date().toISOString().slice(0, 10)}.csv`,
      contenu,
      nbLignes: Math.max(0, lignes.length - 1),
    };
  }
}
