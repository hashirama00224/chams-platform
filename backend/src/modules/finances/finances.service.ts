import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';

@Injectable()
export class FinancesService {
  constructor(private prisma: PrismaService) {}

  async getDashboard(tenantId: string) {
    const commandesLivrees = await this.prisma.commande.findMany({
      where: { tenantId, statut: 'LIVREE' },
      include: { lignes: true },
    });

    const ca = commandesLivrees.reduce((s, c) => s + Number(c.total), 0);
    const coutAchat = commandesLivrees.reduce(
      (s, c) => s + c.lignes.reduce((ls, l) => ls + Number(l.prixAchat) * l.qte, 0),
      0,
    );

    const livraisons = await this.prisma.livraison.findMany({ where: { tenantId } });
    const commissions = livraisons.reduce((s, l) => s + Number(l.commission) + Number(l.carburant), 0);

    const benefice = ca - coutAchat - commissions;
    const tauxMarge = ca > 0 ? (benefice / ca) * 100 : 0;

    // Créances
    const commandesImpayees = await this.prisma.commande.findMany({
      where: { tenantId, statut: { not: 'ANNULEE' }, paiementStatut: { not: 'PAYE_COMPTANT' } },
    });
    const creances = commandesImpayees.reduce((s, c) => s + (Number(c.total) - Number(c.montantPaye)), 0);

    // Dettes fournisseurs
    const achats = await this.prisma.achat.findMany({ where: { tenantId } });
    // Simplifié : total des achats non payés (à affiner avec un suivi de paiement fournisseur)

    // Valeur du stock
    const produits = await this.prisma.produit.findMany({ where: { tenantId, actif: true } });
    const valeurStock = produits.reduce((s, p) => s + Number(p.prixAchat) * p.stock, 0);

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
