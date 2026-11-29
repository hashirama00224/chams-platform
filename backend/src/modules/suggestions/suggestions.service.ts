import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SuggestionsService {
  constructor(private prisma: PrismaService) {}

  // Suggestions de réapprovisionnement
  async getSuggestionsReapprovisionnement(tenantId: string) {
    const produits = await this.prisma.produit.findMany({
      where: { tenantId, actif: true },
    });

    // Ventes des 30 derniers jours
    const il_y_a_30j = new Date();
    il_y_a_30j.setDate(il_y_a_30j.getDate() - 30);

    const commandes = await this.prisma.commande.findMany({
      where: { tenantId, statut: 'LIVREE', date: { gte: il_y_a_30j } },
      include: { lignes: true },
    });

    const ventesParProduit: Record<string, number> = {};
    commandes.forEach((c) => {
      c.lignes.forEach((l) => {
        ventesParProduit[l.produitId] = (ventesParProduit[l.produitId] || 0) + l.qte;
      });
    });

    const suggestions = produits
      .map((p) => {
        const qteVendue30j = ventesParProduit[p.id] || 0;
        const ventesParJour = qteVendue30j / 30;
        const stockDispo = p.stock - p.stockReserve;

        let joursRestants = null;
        let priorite = 'faible';
        let qteRecommandee = 0;

        if (ventesParJour > 0) {
          joursRestants = stockDispo > 0 ? Math.floor(stockDispo / ventesParJour) : 0;
          if (joursRestants <= 7) priorite = 'critique';
          else if (joursRestants <= 15) priorite = 'haute';
          else if (joursRestants <= 30) priorite = 'moyenne';
          qteRecommandee = Math.max(0, Math.ceil(ventesParJour * 45) - stockDispo);
        } else if (stockDispo === 0) {
          priorite = 'critique';
          qteRecommandee = p.seuilAlerte * 2;
        } else if (stockDispo <= p.seuilAlerte) {
          priorite = 'haute';
          qteRecommandee = p.seuilAlerte * 3 - stockDispo;
        }

        return {
          produit: { id: p.id, nom: p.nom, categorie: p.categorie, fournisseur: p.fournisseur, prixAchat: p.prixAchat },
          stockActuel: p.stock,
          stockReserve: p.stockReserve,
          stockDisponible: stockDispo,
          ventesParJour: Math.round(ventesParJour * 100) / 100,
          joursRestants,
          qteRecommandee,
          coutEstime: Math.round(qteRecommandee * p.prixAchat),
          priorite,
          dateRuptureEstimee: joursRestants !== null
            ? new Date(Date.now() + joursRestants * 86400000).toISOString().split('T')[0]
            : null,
        };
      })
      .filter((s) => s.priorite !== 'faible' || s.qteRecommandee > 0)
      .sort((a, b) => {
        const ordre = { critique: 0, haute: 1, moyenne: 2, faible: 3 };
        return (ordre[a.priorite] || 4) - (ordre[b.priorite] || 4);
      });

    return suggestions;
  }

  // Suggestions de commandes clients (rappel si commande habituelle due)
  async getSuggestionsCommandesClients(tenantId: string) {
    const clients = await this.prisma.client.findMany({
      where: { tenantId, actif: true },
    });

    const suggestions = [];

    for (const client of clients) {
      const commandes = await this.prisma.commande.findMany({
        where: { tenantId, clientId: client.id, statut: { not: 'ANNULEE' } },
        orderBy: { date: 'desc' },
      });

      if (commandes.length === 0) continue;

      // Calculer la fréquence moyenne de commande
      const dates = commandes.map((c) => new Date(c.date).getTime()).sort((a, b) => a - b);
      let freqMoyenne = 0;
      if (dates.length >= 2) {
        const intervalles = [];
        for (let i = 1; i < dates.length; i++) {
          intervalles.push(dates[i] - dates[i - 1]);
        }
        freqMoyenne = intervalles.reduce((s, v) => s + v, 0) / intervalles.length;
      }

      const derniereCommande = commandes[0];
      const joursDepuisDerniere = Math.floor((Date.now() - new Date(derniereCommande.date).getTime()) / 86400000);

      // Si le client n'a pas commandé depuis plus que sa fréquence habituelle
      if (freqMoyenne > 0 && joursDepuisDerniere > freqMoyenne / 86400000) {
        suggestions.push({
          client: { id: client.id, nom: client.nom, type: client.type, tel: client.tel },
          derniereCommande: derniereCommande.date,
          joursDepuisDerniere,
          frequenceHabituelle: Math.round(freqMoyenne / 86400000),
          panierMoyen: Math.round(commandes.reduce((s, c) => s + c.total, 0) / commandes.length),
          nbCommandes: commandes.length,
          priorite: joursDepuisDerniere > freqMoyenne / 86400000 * 1.5 ? 'haute' : 'moyenne',
        });
      }
    }

    return suggestions.sort((a, b) => b.joursDepuisDerniere - a.joursDepuisDerniere);
  }

  // Détection des clients à risque (baisse d'activité)
  async getClientsARisque(tenantId: string) {
    const clients = await this.prisma.client.findMany({
      where: { tenantId, actif: true },
    });

    const il_y_a_30j = new Date();
    il_y_a_30j.setDate(il_y_a_30j.getDate() - 30);
    const il_y_a_60j = new Date();
    il_y_a_60j.setDate(il_y_a_60j.getDate() - 60);

    const resultats = [];

    for (const client of clients) {
      const recent = await this.prisma.commande.findMany({
        where: { tenantId, clientId: client.id, statut: 'LIVREE', date: { gte: il_y_a_30j } },
      });
      const precedent = await this.prisma.commande.findMany({
        where: { tenantId, clientId: client.id, statut: 'LIVREE', date: { gte: il_y_a_60j, lt: il_y_a_30j } },
      });

      const caRecent = recent.reduce((s, c) => s + c.total, 0);
      const caPrecedent = precedent.reduce((s, c) => s + c.total, 0);

      if (caPrecedent > 0 && caRecent < caPrecedent * 0.5) {
        resultats.push({
          client: { id: client.id, nom: client.nom, type: client.type, tel: client.tel },
          caRecent: Math.round(caRecent),
          caPrecedent: Math.round(caPrecedent),
          baisse: Math.round((1 - caRecent / caPrecedent) * 100),
          priorite: caRecent === 0 ? 'critique' : 'haute',
        });
      }
    }

    return resultats.sort((a, b) => b.baisse - a.baisse);
  }
}
