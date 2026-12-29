import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SEUIL_PEREMPTION_JOURS, statutPeremption } from '../../common/utils/peremption.util';

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  private normaliserPagination(page?: number, limit?: number) {
    const pageSure = Number.isFinite(page) && (page as number) > 0 ? Math.floor(page as number) : 1;
    const limiteSure =
      Number.isFinite(limit) && (limit as number) > 0 ? Math.min(100, Math.floor(limit as number)) : 50;
    return { page: pageSure, limit: limiteSure };
  }

  /**
   * Visibilité des notifications : chacun voit les siennes ; le personnel voit
   * aussi les notifications diffusées à toute l'entreprise (userId null).
   */
  private clauseVisibilite(userId?: string, inclureDiffusees = false) {
    if (!userId) return {};
    if (inclureDiffusees) return { OR: [{ userId }, { userId: null }] };
    return { userId };
  }

  async findAll(
    tenantId: string,
    userId?: string,
    page = 1,
    limit = 50,
    inclureDiffusees = false,
  ) {
    const pagination = this.normaliserPagination(page, limit);
    const skip = (pagination.page - 1) * pagination.limit;
    const where: any = {
      tenantId,
      ...this.clauseVisibilite(userId, inclureDiffusees),
    };

    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        skip,
        take: pagination.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where }),
    ]);

    return { data, meta: { page: pagination.page, limit: pagination.limit, total } };
  }

  async create(tenantId: string, data: any) {
    if (data.userId) {
      const destinataire = await this.prisma.user.findFirst({
        where: { id: data.userId, tenantId },
        select: { id: true },
      });
      if (!destinataire) throw new BadRequestException('Destinataire introuvable');
    }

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

  async marquerLue(tenantId: string, id: string, userId?: string, inclureDiffusees = false) {
    const where: any = {
      id,
      tenantId,
      ...this.clauseVisibilite(userId, inclureDiffusees),
    };
    const resultat = await this.prisma.notification.updateMany({
      where,
      data: { lue: true },
    });
    if (resultat.count === 0) {
      throw new NotFoundException('Notification introuvable');
    }
    return { success: true, id };
  }

  async getNonLues(tenantId: string, userId?: string, inclureDiffusees = false) {
    const where: any = {
      tenantId,
      lue: false,
      ...this.clauseVisibilite(userId, inclureDiffusees),
    };
    return this.prisma.notification.count({ where });
  }

  // Générer des notifications automatiques (diffusées à l'entreprise si userId absent)
  async genererNotificationsAutomatiques(tenantId: string, userId?: string) {
    const notifications: Array<{
      tenantId: string;
      userId: string | null;
      type: string;
      titre: string;
      message: string;
      canal: string;
      statut: string;
    }> = [];
    const base = {
      tenantId,
      userId: userId || null,
      canal: 'IN_APP',
      statut: 'EN_ATTENTE',
    };

    // 1. Produits en rupture
    const produits = await this.prisma.produit.findMany({
      where: { tenantId, actif: true },
    });
    const ruptures = produits.filter((p) => p.stock - Number(p.stockReserve || 0) <= 0);
    if (ruptures.length > 0) {
      notifications.push({
        ...base,
        type: 'RUPTURE_STOCK',
        titre: `${ruptures.length} produit(s) en rupture`,
        message: ruptures.map((p) => p.nom).join(', '),
      });
    }

    // 2. Stock faible
    const faibles = produits.filter(
      (p) => p.stock - Number(p.stockReserve || 0) > 0 && p.stock <= p.seuilAlerte,
    );
    if (faibles.length > 0) {
      notifications.push({
        ...base,
        type: 'STOCK_FAIBLE',
        titre: `${faibles.length} produit(s) en stock faible`,
        message: faibles.map((p) => `${p.nom} (${p.stock})`).join(', '),
      });
    }

    // 2 bis. Péremption : produits périmés ou bientôt périmés encore en stock.
    const maintenant = new Date();
    const avecDate = produits.filter((p) => p.stock > 0 && p.datePeremption);
    const perimes = avecDate.filter(
      (p) => statutPeremption(p.datePeremption, SEUIL_PEREMPTION_JOURS, maintenant) === 'PERIME',
    );
    if (perimes.length > 0) {
      notifications.push({
        ...base,
        type: 'PRODUIT_PERIME',
        titre: `${perimes.length} produit(s) périmé(s) en stock`,
        message: perimes
          .map((p) => `${p.nom}${p.numeroLot ? ` (lot ${p.numeroLot})` : ''}`)
          .join(', '),
      });
    }
    const bientotPerimes = avecDate.filter(
      (p) => statutPeremption(p.datePeremption, SEUIL_PEREMPTION_JOURS, maintenant) === 'PROCHE',
    );
    if (bientotPerimes.length > 0) {
      notifications.push({
        ...base,
        type: 'PEREMPTION_PROCHE',
        titre: `${bientotPerimes.length} produit(s) bientôt périmé(s)`,
        message: bientotPerimes
          .map((p) => {
            const date = new Date(p.datePeremption as Date).toLocaleDateString('fr-FR');
            return `${p.nom}${p.numeroLot ? ` (lot ${p.numeroLot})` : ''} - ${date}`;
          })
          .join(', '),
      });
    }

    // 3. Créances en retard
    const commandes = await this.prisma.commande.findMany({
      where: { tenantId, statut: { not: 'ANNULEE' }, paiementStatut: { not: 'PAYE_COMPTANT' } },
    });
    const enRetard = commandes.filter((c) => {
      if (!c.echeance || new Date(c.echeance) >= new Date()) return false;
      return Number(c.total) - Number(c.montantPaye) > 0;
    });
    if (enRetard.length > 0) {
      const total = enRetard.reduce((s, c) => s + (Number(c.total) - Number(c.montantPaye)), 0);
      notifications.push({
        ...base,
        type: 'CREANCE_RETARD',
        titre: `${enRetard.length} créance(s) en retard`,
        message: `Total: ${Math.round(total)} FCFA`,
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
        ...base,
        type: 'CLIENT_INACTIF',
        titre: `${inactifs.length} client(s) inactif(s)`,
        message: inactifs.map((c) => c.nom).slice(0, 5).join(', '),
      });
    }

    // Déduplication quotidienne : une même alerte n'est créée qu'une fois par jour.
    const destinataire = userId || null;
    let nouvelles = notifications;
    if (notifications.length > 0) {
      const debutJour = new Date();
      debutJour.setHours(0, 0, 0, 0);
      const dejaCreees = await this.prisma.notification.findMany({
        where: {
          tenantId,
          userId: destinataire,
          type: { in: notifications.map((n) => n.type) },
          createdAt: { gte: debutJour },
        },
        select: { type: true },
      });
      const typesDeja = new Set(dejaCreees.map((n) => n.type));
      nouvelles = notifications.filter((n) => !typesDeja.has(n.type));
    }

    // Créer les notifications
    if (nouvelles.length > 0) {
      await this.prisma.notification.createMany({ data: nouvelles });
    }

    return {
      generated: nouvelles.length,
      skipped: notifications.length - nouvelles.length,
      notifications: nouvelles,
    };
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
