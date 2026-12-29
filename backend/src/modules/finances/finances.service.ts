import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';
import { SEUIL_PEREMPTION_JOURS, statutPeremption } from '../../common/utils/peremption.util';

@Injectable()
export class FinancesService {
  constructor(private prisma: PrismaService) {}

  async getDashboard(tenantId: string) {
    const maintenant = new Date();
    const debutJour = new Date(maintenant);
    debutJour.setHours(0, 0, 0, 0);
    const debutMois = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1);
    debutMois.setHours(0, 0, 0, 0);
    const debutFenetre = new Date(debutJour);
    debutFenetre.setDate(debutFenetre.getDate() - 6);

    const [
      commandesLivrees,
      livraisons,
      commandesImpayees,
      produits,
      commandesMois,
      paiementsMois,
      commandesAValider,
      commandesAPreparer,
      commandesALivrer,
    ] = await Promise.all([
      this.prisma.commande.findMany({
        where: { tenantId, statut: 'LIVREE' },
        include: { lignes: true },
      }),
      this.prisma.livraison.findMany({ where: { tenantId } }),
      this.prisma.commande.findMany({
        where: { tenantId, statut: { not: 'ANNULEE' }, paiementStatut: { not: 'PAYE_COMPTANT' } },
      }),
      this.prisma.produit.findMany({ where: { tenantId, actif: true } }),
      this.prisma.commande.findMany({
        where: { tenantId, statut: { not: 'ANNULEE' }, date: { gte: debutMois } },
        select: { date: true, total: true },
      }),
      this.prisma.paiement.findMany({
        where: { tenantId, date: { gte: debutMois } },
        select: { date: true, montant: true },
      }),
      this.prisma.commande.count({ where: { tenantId, statut: 'EN_ATTENTE_VALIDATION' } }),
      this.prisma.commande.count({
        where: {
          tenantId,
          statut: { in: ['VALIDEE', 'EN_PREPARATION', 'PARTIELLEMENT_DISPONIBLE'] },
        },
      }),
      this.prisma.commande.count({
        where: { tenantId, statut: { in: ['PRETE', 'EXPEDIEE'] } },
      }),
    ]);

    const ca = commandesLivrees.reduce((s, c) => s + Number(c.total), 0);
    const coutAchat = commandesLivrees.reduce(
      (s, c) => s + c.lignes.reduce((ls, l) => ls + Number(l.prixAchat) * l.qte, 0),
      0,
    );

    const commissions = livraisons.reduce((s, l) => s + Number(l.commission) + Number(l.carburant), 0);

    const benefice = ca - coutAchat - commissions;
    const tauxMarge = ca > 0 ? (benefice / ca) * 100 : 0;

    // Créances
    const creances = commandesImpayees.reduce((s, c) => {
      const reste = Number(c.total) - Number(c.montantPaye);
      return s + Math.max(0, reste);
    }, 0);
    const creancesEchuesDetail = commandesImpayees.filter((c) => {
      if (!c.echeance || new Date(c.echeance) >= maintenant) return false;
      return Number(c.total) - Number(c.montantPaye) > 0;
    });
    const creancesEchues = creancesEchuesDetail.reduce(
      (s, c) => s + (Number(c.total) - Number(c.montantPaye)),
      0,
    );

    // Valeur du stock
    const valeurStock = produits.reduce((s, p) => s + Number(p.prixAchat) * p.stock, 0);

    // Activité du jour / du mois (commandes livrées pour le CA, toutes commandes non annulées pour le volume)
    const caJour = commandesLivrees
      .filter((c) => new Date(c.date) >= debutJour)
      .reduce((s, c) => s + Number(c.total), 0);
    const caMois = commandesLivrees
      .filter((c) => new Date(c.date) >= debutMois)
      .reduce((s, c) => s + Number(c.total), 0);
    const nbCommandesJour = commandesMois.filter((c) => new Date(c.date) >= debutJour).length;
    const nbCommandesMois = commandesMois.length;

    // Encaissements réels (table paiements)
    const encaissementsJour = paiementsMois
      .filter((p) => new Date(p.date) >= debutJour)
      .reduce((s, p) => s + Number(p.montant), 0);
    const encaissementsMois = paiementsMois.reduce((s, p) => s + Number(p.montant), 0);

    // Activité des 7 derniers jours (CA livré + nombre de commandes livrées)
    const cleJour = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const parJour = new Map<string, { ca: number; nb: number }>();
    for (const c of commandesLivrees) {
      const cle = cleJour(new Date(c.date));
      const stats = parJour.get(cle) || { ca: 0, nb: 0 };
      stats.ca += Number(c.total);
      stats.nb += 1;
      parJour.set(cle, stats);
    }
    const activite7Jours: Array<{ date: string; label: string; ca: number; nb: number }> = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(debutFenetre);
      d.setDate(debutFenetre.getDate() + i);
      const cle = cleJour(d);
      const stats = parJour.get(cle) || { ca: 0, nb: 0 };
      activite7Jours.push({
        date: cle,
        label: d.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit' }),
        ca: Math.round(stats.ca),
        nb: stats.nb,
      });
    }

    return {
      ca: Math.round(Number(ca)),
      coutAchat: Math.round(Number(coutAchat)),
      commissions: Math.round(Number(commissions)),
      benefice: Math.round(Number(benefice)),
      tauxMarge: Math.round(tauxMarge * 10) / 10,
      creances: Math.round(Number(creances)),
      nbCreances: commandesImpayees.length,
      valeurStock: Math.round(Number(valeurStock)),
      nbProduits: produits.length,
      nbProduitsRupture: produits.filter((p) => p.stock <= 0).length,
      nbProduitsStockFaible: produits.filter((p) => p.stock > 0 && p.stock <= p.seuilAlerte).length,
      nbProduitsPerimes: produits.filter(
        (p) => p.stock > 0 && statutPeremption(p.datePeremption, SEUIL_PEREMPTION_JOURS, maintenant) === 'PERIME',
      ).length,
      nbProduitsPeremptionProche: produits.filter(
        (p) => p.stock > 0 && statutPeremption(p.datePeremption, SEUIL_PEREMPTION_JOURS, maintenant) === 'PROCHE',
      ).length,

      // Indicateurs de pilotage
      caJour: Math.round(caJour),
      caMois: Math.round(caMois),
      nbCommandesJour,
      nbCommandesMois,
      encaissementsJour: Math.round(encaissementsJour),
      encaissementsMois: Math.round(encaissementsMois),
      creancesEchues: Math.round(creancesEchues),
      nbCreancesEchues: creancesEchuesDetail.length,
      commandesAValider,
      commandesAPreparer,
      commandesALivrer,
      activite7Jours,
    };
  }

  async getCreances(tenantId: string) {
    const commandes = await this.prisma.commande.findMany({
      where: { tenantId, statut: { not: 'ANNULEE' }, paiementStatut: { not: 'PAYE_COMPTANT' } },
      orderBy: { date: 'asc' },
    });

    return commandes.map((c) => ({
      commande: convertDecimalToNumber(c),
      reste: Number(c.total) - Number(c.montantPaye),
      retard: c.echeance ? new Date(c.echeance) < new Date() : false,
    }));
  }

  // Synthèse par mois
  async getSyntheseMensuelle(tenantId: string) {
    const commandes = await this.prisma.commande.findMany({
      where: { tenantId, statut: 'LIVREE' },
      include: { lignes: true },
    });

    const byMonth: Record<string, { ca: number; achats: number; nb: number }> = {};
    commandes.forEach((c) => {
      const m = c.date.toISOString().substr(0, 7);
      if (!byMonth[m]) byMonth[m] = { ca: 0, achats: 0, nb: 0 };
      byMonth[m].ca += Number(c.total);
      byMonth[m].achats += c.lignes.reduce((s, l) => s + Number(l.prixAchat) * l.qte, 0);
      byMonth[m].nb++;
    });

    return Object.entries(byMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([mois, d]) => ({
        mois,
        ca: Math.round(d.ca),
        achats: Math.round(d.achats),
        benefice: Math.round(d.ca - d.achats),
        marge: d.ca > 0 ? Math.round(((d.ca - d.achats) / d.ca) * 1000) / 10 : 0,
        nb: d.nb,
      }));
  }

  // Top clients par CA
  async getTopClients(tenantId: string, limit = 10) {
    const commandes = await this.prisma.commande.findMany({
      where: { tenantId, statut: 'LIVREE' },
    });

    const byClient: Record<string, { ca: number; nb: number }> = {};
    commandes.forEach((c) => {
      if (!byClient[c.clientNom]) byClient[c.clientNom] = { ca: 0, nb: 0 };
      byClient[c.clientNom].ca += Number(c.total);
      byClient[c.clientNom].nb++;
    });

    return Object.entries(byClient)
      .sort((a, b) => b[1].ca - a[1].ca)
      .slice(0, limit)
      .map(([nom, d]) => ({ nom, ca: Math.round(d.ca), nb: d.nb }));
  }
}
