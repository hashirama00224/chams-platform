import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, userId?: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const where: any = { tenantId };
    if (userId) where.userId = userId;

    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where }),
    ]);

    return { data, meta: { page, limit, total } };
  }

  async create(tenantId: string, data: any) {
    return this.prisma.notification.create({
      data: {
        tenantId,
        userId: data.userId || null,
        type: data.type,
        titre: data.titre,
        message: data.message,
        canal: data.canal || 'IN_APP',
        statut: 'EN_ATTENTE',
      },
    });
  }

  async marquerLue(tenantId: string, id: string) {
    return this.prisma.notification.update({
      where: { id },
      data: { lue: true },
    });
  }

  async getNonLues(tenantId: string, userId?: string) {
    const where: any = { tenantId, lue: false };
    if (userId) where.userId = userId;
    return this.prisma.notification.count({ where });
  }

  // Générer des notifications automatiques
  async genererNotificationsAutomatiques(tenantId: string) {
    const notifications = [];

    // 1. Produits en rupture
    const produits = await this.prisma.produit.findMany({
      where: { tenantId, actif: true },
    });
    const ruptures = produits.filter((p) => p.stock <= 0);
    if (ruptures.length > 0) {
      notifications.push({
        tenantId,
        type: 'RUPTURE_STOCK',
        titre: `${ruptures.length} produit(s) en rupture`,
        message: ruptures.map((p) => p.nom).join(', '),
        canal: 'IN_APP',
      });
    }

    // 2. Stock faible
    const faibles = produits.filter((p) => p.stock > 0 && p.stock <= p.seuilAlerte);
    if (faibles.length > 0) {
      notifications.push({
        tenantId,
        type: 'STOCK_FAIBLE',
        titre: `${faibles.length} produit(s) en stock faible`,
        message: faibles.map((p) => `${p.nom} (${p.stock})`).join(', '),
        canal: 'IN_APP',
      });
    }

    // 3. Créances en retard
    const commandes = await this.prisma.commande.findMany({
      where: { tenantId, statut: { not: 'ANNULEE' }, paiementStatut: { not: 'PAYE_COMPTANT' } },
    });
    const enRetard = commandes.filter((c) => c.echeance && new Date(c.echeance) < new Date());
    if (enRetard.length > 0) {
      const total = enRetard.reduce((s, c) => s + (Number(c.total) - Number(c.montantPaye)), 0);
      notifications.push({
        tenantId,
        type: 'CREANCE_RETARD',
        titre: `${enRetard.length} créance(s) en retard`,
        message: `Total: ${Math.round(total)} FCFA`,
        canal: 'IN_APP',
      });
    }

    // 4. Clients inactifs
    const clients = await this.prisma.client.findMany({ where: { tenantId, actif: true } });
    const inactifs = clients.filter((c) => {
      if (!c.lastPurchase) return false;
      const jours = Math.floor((Date.now() - new Date(c.lastPurchase).getTime()) / 86400000);
      return jours >= 15;
    });
    if (inactifs.length > 0) {
      notifications.push({
        tenantId,
        type: 'CLIENT_INACTIF',
        titre: `${inactifs.length} client(s) inactif(s)`,
        message: inactifs.map((c) => c.nom).slice(0, 5).join(', '),
        canal: 'IN_APP',
      });
    }

    // Créer les notifications
    for (const notif of notifications) {
      await this.prisma.notification.create({ data: notif });
    }

    return { generated: notifications.length, notifications };
  }

  // Templates de messages WhatsApp
  getTemplates() {
    return [
      {
        id: 'relance',
        nom: 'Relance commande',
        template: 'Bonjour {prenom} ! 👋\n\nJe suis votre distributeur CHAMS ENTREPRISE GROUPS.\n\nCela fait un moment qu\'on ne s\'est pas vus (votre dernière commande date du {derniereCommande}) — je voulais passer vous voir cette semaine pour vous présenter nos nouveautés et vous proposer un réassort.\n\n📦 Vos produits habituels sont disponibles.\n\nÊtes-vous disponible cette semaine ? 🙏\n\nChams Entreprise Groups — Distribution Abidjan',
      },
      {
        id: 'commande',
        nom: 'Proposition de commande',
        template: 'Bonjour {prenom} ! 👋\n\nVoici notre proposition de commande du jour :\n\n{produits}\n\n📦 Livraison gratuite sur Abidjan.\n💬 Répondez avec les quantités souhaitées.\n\nChams Entreprise Groups',
      },
      {
        id: 'promo',
        nom: 'Promotion flash',
        template: '🎁 OFFRE SPÉCIALE CHAMS ENTREPRISE GROUPS 🎁\n\nBonjour {prenom} !\n\nCette semaine uniquement : {description}\n\n⏰ Offre valable jusqu\'au {dateFin} !\n\n📞 Commandez maintenant, livraison sous 24h.\n\nChams Entreprise Groups — Distribution Abidjan',
      },
      {
        id: 'confirmation',
        nom: 'Confirmation livraison',
        template: 'Bonjour {prenom} ! ✅\n\nJe vous confirme la livraison de votre commande {numCommande}.\n\n📅 Date : {dateLivraison}\n⏰ Heure : {heure}\n💰 Montant à préparer : {montant} FCFA\n\nMon livreur passera à l\'adresse habituelle.\n\nChams Entreprise Groups — Merci pour votre confiance 🙏',
      },
      {
        id: 'rappel_paiement',
        nom: 'Rappel de paiement',
        template: 'Bonjour {prenom} ! 💳\n\nUn petit rappel concernant le solde de {montant} FCFA pour votre commande {numCommande}.\n\nMerci de nous contacter pour le règlement.\n\nChams Entreprise Groups — Distribution Abidjan',
      },
    ];
  }
}
