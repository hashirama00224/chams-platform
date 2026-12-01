import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber } from '../../common/utils/decimal.util';

const MOIS_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

function bornesMois(mois: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(mois || '');
  if (!match) throw new BadRequestException('Format de mois invalide (attendu: YYYY-MM)');
  const annee = Number(match[1]);
  const moisIndex = Number(match[2]) - 1;
  if (moisIndex < 0 || moisIndex > 11) throw new BadRequestException('Mois invalide');
  return {
    debut: new Date(Date.UTC(annee, moisIndex, 1)),
    fin: new Date(Date.UTC(annee, moisIndex + 1, 1)),
    libelle: `${MOIS_FR[moisIndex]} ${annee}`,
  };
}

function cleMois(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

@Injectable()
export class RapportsService {
  constructor(private prisma: PrismaService) {}

  async getMoisDisponibles(tenantId: string) {
    const [commandes, achats, livraisons] = await Promise.all([
      this.prisma.commande.findMany({ where: { tenantId }, select: { date: true } }),
      this.prisma.achat.findMany({ where: { tenantId }, select: { date: true } }),
      this.prisma.livraison.findMany({ where: { tenantId }, select: { date: true } }),
    ]);

    const mois = new Set<string>();
    for (const item of [...commandes, ...achats, ...livraisons]) {
      if (item.date) mois.add(cleMois(item.date));
    }
    mois.add(cleMois(new Date()));

    return Array.from(mois)
      .sort()
      .reverse()
      .map((valeur) => {
        const [annee, index] = valeur.split('-').map(Number);
        return { valeur, libelle: `${MOIS_FR[index - 1]} ${annee}` };
      });
  }

  async getRapportMensuel(tenantId: string, mois: string) {
    const { debut, fin, libelle } = bornesMois(mois);

    const [commandes, achats, livraisons, creances, produits, derniersMois] =
      await Promise.all([
        this.prisma.commande.findMany({
          where: { tenantId, date: { gte: debut, lt: fin } },
          include: {
            lignes: {
              include: { produit: { select: { categorie: true } } },
            },
          },
          orderBy: { date: 'desc' },
        }),
        this.prisma.achat.findMany({
          where: { tenantId, date: { gte: debut, lt: fin } },
        }),
        this.prisma.livraison.findMany({
          where: { tenantId, date: { gte: debut, lt: fin } },
        }),
        this.prisma.commande.findMany({
          where: {
            tenantId,
            statut: { not: 'ANNULEE' },
            paiementStatut: { in: ['NON_PAYE', 'PARTIELLEMENT_PAYE'] },
          },
        }),
        this.prisma.produit.findMany({
          where: { tenantId, actif: true },
          select: { stock: true, seuilAlerte: true, prixAchat: true },
        }),
        this.prisma.commande.findMany({
          where: {
            tenantId,
            statut: 'LIVREE',
            date: {
              gte: new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth() - 5, 1)),
              lt: fin,
            },
          },
          select: { date: true, total: true },
        }),
      ]);

    const livrees = commandes.filter((c) => c.statut === 'LIVREE');
    const annulees = commandes.filter((c) => c.statut === 'ANNULEE');

    const ca = livrees.reduce((s, c) => s + Number(c.total), 0);
    const coutAchatVendu = livrees.reduce(
      (s, c) => s + c.lignes.reduce((ls, l) => ls + Number(l.prixAchat) * l.qte, 0),
      0,
    );
    const coutAppro = achats.reduce((s, a) => s + Number(a.total), 0);
    const commissions = livraisons.reduce(
      (s, l) => s + Number(l.commission) + Number(l.carburant),
      0,
    );
    const benefice = ca - coutAchatVendu - commissions;
    const marge = ca > 0 ? (benefice / ca) * 100 : 0;
    const panierMoyen = livrees.length > 0 ? ca / livrees.length : 0;

    // Top clients du mois (commandes livrées)
    const parClient = new Map<string, number>();
    for (const c of livrees) {
      parClient.set(c.clientNom, (parClient.get(c.clientNom) || 0) + Number(c.total));
    }
    const topClients = Array.from(parClient.entries())
      .map(([nom, caClient]) => ({ nom, ca: Math.round(caClient) }))
      .sort((a, b) => b.ca - a.ca)
      .slice(0, 5);

    // Top produits du mois + répartition catégories
    const parProduit = new Map<string, { qte: number; ca: number }>();
    const parCategorie = new Map<string, number>();
    for (const c of livrees) {
      for (const l of c.lignes) {
        const existant = parProduit.get(l.produitNom) || { qte: 0, ca: 0 };
        existant.qte += l.qte;
        existant.ca += l.qte * Number(l.prixUnit);
        parProduit.set(l.produitNom, existant);

        const categorie = (l as any).produit?.categorie || 'Non classé';
        parCategorie.set(categorie, (parCategorie.get(categorie) || 0) + l.qte * Number(l.prixUnit));
      }
    }
    const topProduits = Array.from(parProduit.entries())
      .map(([nom, valeur]) => ({ nom, qte: valeur.qte, ca: Math.round(valeur.ca) }))
      .sort((a, b) => b.qte - a.qte)
      .slice(0, 5);
    const repartitionCategories = Array.from(parCategorie.entries())
      .map(([categorie, valeur]) => ({ categorie, ca: Math.round(valeur) }))
      .sort((a, b) => b.ca - a.ca);

    const totalCreances = creances.reduce(
      (s, c) => s + Math.max(0, Number(c.total) - Number(c.montantPaye)),
      0,
    );

    // Alertes stock calculées côté application (seuil par produit)
    const alertesStock = produits.filter((p) => p.stock <= p.seuilAlerte).length;
    const valeurStock = produits.reduce((s, p) => s + p.stock * Number(p.prixAchat), 0);

    // Évolution du CA sur 6 mois
    const evolutionMap = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth() - i, 1));
      evolutionMap.set(cleMois(d), 0);
    }
    for (const c of derniersMois) {
      const cle = cleMois(c.date);
      if (evolutionMap.has(cle)) {
        evolutionMap.set(cle, (evolutionMap.get(cle) || 0) + Number(c.total));
      }
    }
    const evolution = Array.from(evolutionMap.entries()).map(([valeur, caMois]) => {
      const [annee, index] = valeur.split('-').map(Number);
      return {
        mois: valeur,
        libelle: `${MOIS_FR[index - 1].slice(0, 4)} ${annee}`,
        ca: Math.round(caMois),
      };
    });

    return convertDecimalToNumber({
      mois,
      libelleMois: libelle,
      genereLe: new Date().toISOString(),
      ca: Math.round(ca),
      coutAchatVendu: Math.round(coutAchatVendu),
      coutAppro: Math.round(coutAppro),
      commissions: Math.round(commissions),
      benefice: Math.round(benefice),
      marge: Number(marge.toFixed(1)),
      nbCommandes: commandes.length,
      nbLivrees: livrees.length,
      nbAnnulees: annulees.length,
      panierMoyen: Math.round(panierMoyen),
      totalCreances: Math.round(totalCreances),
      nbCreances: creances.length,
      alertesStock,
      valeurStock: Math.round(valeurStock),
      topClients,
      topProduits,
      repartitionCategories,
      evolution,
    });
  }

  async getBonLivraison(tenantId: string, commandeId: string) {
    const commande = await this.prisma.commande.findFirst({
      where: { id: commandeId, tenantId },
      include: {
        lignes: { include: { produit: { select: { ref: true, categorie: true, unite: true } } } },
        client: true,
        paiements: true,
      },
    });
    if (!commande) throw new NotFoundException('Commande non trouvée');

    const [livraison, entreprise] = await Promise.all([
      this.prisma.livraison.findFirst({
        where: { tenantId, cmdIds: { has: commandeId } },
        include: { livreur: { select: { nom: true, prenom: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.parametresEntreprise.findUnique({ where: { tenantId } }),
    ]);

    return convertDecimalToNumber({ commande, livraison, entreprise });
  }
}
