import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber } from '../../common/utils/decimal.util';

type ModeleWhatsApp = {
  id: string;
  nom: string;
  description: string;
  variables: string[];
  template: string;
};

const MODELES: ModeleWhatsApp[] = [
  {
    id: 'relance',
    nom: 'Relance client',
    description: 'Réactiver un client qui n’a pas commandé récemment',
    variables: ['prenom', 'derniereCommande', 'entreprise'],
    template:
      "Bonjour {prenom} ! 👋\n\nJe suis votre distributeur {entreprise}.\n\nCela fait un moment qu'on ne s'est pas vus (votre dernière commande date du {derniereCommande}) — je voulais passer vous voir cette semaine pour vous présenter nos nouveautés et vous proposer un réassort.\n\n📦 Vos produits habituels sont disponibles.\n\nÊtes-vous disponible cette semaine ? 🙏\n\n{entreprise} — Distribution Abidjan",
  },
  {
    id: 'proposition',
    nom: 'Proposition de commande',
    description: 'Envoyer une proposition de réassort avec les produits habituels',
    variables: ['prenom', 'produits', 'entreprise'],
    template:
      'Bonjour {prenom} ! 👋\n\nVoici notre proposition de commande du jour :\n\n{produits}\n\n📦 Livraison gratuite sur Abidjan.\n💬 Répondez avec les quantités souhaitées.\n\n{entreprise}',
  },
  {
    id: 'promo',
    nom: 'Promotion flash',
    description: 'Annoncer une offre limitée dans le temps',
    variables: ['prenom', 'description', 'dateFin', 'entreprise'],
    template:
      '🎁 OFFRE SPÉCIALE {entreprise} 🎁\n\nBonjour {prenom} !\n\nCette semaine uniquement : {description}\n\n⏰ Offre valable jusqu’au {dateFin} !\n\n📞 Commandez maintenant, livraison sous 24h.\n\n{entreprise} — Distribution Abidjan',
  },
  {
    id: 'confirmation',
    nom: 'Confirmation de livraison',
    description: 'Prévenir le client du passage du livreur',
    variables: ['prenom', 'numCommande', 'dateLivraison', 'heure', 'montant', 'entreprise'],
    template:
      'Bonjour {prenom} ! ✅\n\nJe vous confirme la livraison de votre commande {numCommande}.\n\n📅 Date : {dateLivraison}\n⏰ Heure : {heure}\n💰 Montant à préparer : {montant} FCFA\n\nMon livreur passera à l’adresse habituelle.\n\n{entreprise} — Merci pour votre confiance 🙏',
  },
  {
    id: 'rappel_paiement',
    nom: 'Rappel de paiement',
    description: 'Relancer un client sur un solde impayé',
    variables: ['prenom', 'montant', 'numCommande', 'entreprise'],
    template:
      'Bonjour {prenom} ! 💳\n\nUn petit rappel concernant le solde de {montant} FCFA pour votre commande {numCommande}.\n\nMerci de nous contacter pour le règlement.\n\n{entreprise} — Distribution Abidjan',
  },
  {
    id: 'bienvenue',
    nom: 'Message de bienvenue',
    description: 'Accueillir un nouveau client',
    variables: ['prenom', 'entreprise'],
    template:
      'Bonjour {prenom} ! 🎉\n\nBienvenue chez {entreprise} !\n\nNous sommes ravis de vous compter parmi nos clients. Notre équipe reste à votre disposition pour vos commandes et vos questions.\n\n📞 Livraison rapide sur Abidjan.\n\n{entreprise} — Merci pour votre confiance 🙏',
  },
];

@Injectable()
export class WhatsappService {
  constructor(private prisma: PrismaService) {}

  getModeles() {
    return MODELES;
  }

  async getClients(tenantId: string) {
    const clients = await this.prisma.client.findMany({
      where: { tenantId, actif: true },
      orderBy: { nom: 'asc' },
    });
    if (!clients.length) return [];

    const commandes = await this.prisma.commande.findMany({
      where: {
        tenantId,
        clientId: { in: clients.map((c) => c.id) },
        statut: { not: 'ANNULEE' },
      },
      orderBy: { date: 'desc' },
    });

    const parClient = new Map<string, typeof commandes>();
    for (const commande of commandes) {
      const liste = parClient.get(commande.clientId) || [];
      liste.push(commande);
      parClient.set(commande.clientId, liste);
    }

    return clients.map((client) => {
      const liste = parClient.get(client.id) || [];
      const derniere = liste[0];
      const solde = liste.reduce(
        (s, c) => s + Math.max(0, Number(c.total) - Number(c.montantPaye || 0)),
        0,
      );
      return convertDecimalToNumber({
        id: client.id,
        nom: client.nom,
        type: client.type,
        tel: client.tel,
        responsable: client.responsable,
        quartier: client.quartier,
        commune: client.commune,
        adresse: client.adresse,
        caTotal: client.caTotal,
        lastPurchase: client.lastPurchase,
        nbCommandes: liste.length,
        solde: Math.round(solde),
        derniereCommande: derniere
          ? { num: derniere.num, date: derniere.date, total: derniere.total }
          : null,
      });
    });
  }

  async construireMessage(
    tenantId: string,
    dto: {
      clientId: string;
      modeleId: string;
      variables?: Record<string, string>;
      montant?: number;
    },
  ) {
    if (!dto?.clientId) throw new BadRequestException('Client requis');
    const modele = MODELES.find((m) => m.id === dto.modeleId);
    if (!modele) throw new BadRequestException('Modèle de message inconnu');

    const client = await this.prisma.client.findFirst({
      where: { id: dto.clientId, tenantId },
    });
    if (!client) throw new NotFoundException('Client non trouvé');

    const [derniereCommande, entreprise] = await Promise.all([
      this.prisma.commande.findFirst({
        where: { tenantId, clientId: client.id, statut: { not: 'ANNULEE' } },
        orderBy: { date: 'desc' },
        include: { lignes: { take: 10 } },
      }),
      this.prisma.parametresEntreprise.findUnique({ where: { tenantId } }),
    ]);

    const variables: Record<string, string> = {
      prenom: this.prenomClient(client),
      nomClient: client.nom,
      entreprise: entreprise?.nomEntreprise || 'CHAMS ENTREPRISE GROUPS',
      derniereCommande: derniereCommande
        ? this.formatDate(derniereCommande.date)
        : '—',
      numCommande: derniereCommande?.num || '—',
      montant: this.formatMontant(
        dto.montant ?? (derniereCommande ? Number(derniereCommande.total) : 0),
      ),
      produits:
        derniereCommande?.lignes?.length
          ? derniereCommande.lignes
              .map((l) => `• ${l.qte} × ${l.produitNom}`)
              .join('\n')
          : 'Nos produits du jour vous attendent en boutique.',
      dateLivraison: dto.variables?.dateLivraison || this.formatDate(new Date()),
      heure: dto.variables?.heure || '08h00 - 12h00',
      description: dto.variables?.description || 'nos meilleures ventes à prix réduit',
      dateFin: dto.variables?.dateFin || this.formatDate(this.dansNJours(7)),
    };

    // Variables libres fournies par l'utilisateur (sans écraser les valeurs calculées vides)
    for (const [cle, valeur] of Object.entries(dto.variables || {})) {
      if (valeur !== undefined && valeur !== null && valeur !== '') {
        variables[cle] = String(valeur);
      }
    }

    const message = modele.template.replace(/\{(\w+)\}/g, (_, cle) =>
      variables[cle] !== undefined ? variables[cle] : `{${cle}}`,
    );

    const telephone = this.normaliserTelephone(client.tel);
    const lien = telephone
      ? `https://wa.me/${telephone}?text=${encodeURIComponent(message)}`
      : null;

    return {
      modeleId: modele.id,
      modeleNom: modele.nom,
      client: { id: client.id, nom: client.nom, tel: client.tel },
      telephone,
      message,
      lien,
      variables,
    };
  }

  async journaliser(
    tenantId: string,
    utilisateurId: string | undefined,
    dto: { clientId?: string; modeleId?: string; telephone?: string; message?: string },
  ) {
    if (!dto?.clientId || !dto?.message) {
      throw new BadRequestException('Client et message requis');
    }
    const client = await this.prisma.client.findFirst({
      where: { id: dto.clientId, tenantId },
      select: { id: true, nom: true },
    });
    if (!client) throw new NotFoundException('Client non trouvé');

    return this.prisma.auditLog.create({
      data: {
        tenantId,
        userId: utilisateurId || null,
        action: 'WHATSAPP_ENVOI',
        entite: 'Client',
        entiteId: client.id,
        details: {
          client: client.nom,
          modele: dto.modeleId || null,
          telephone: dto.telephone || null,
          message: dto.message,
        },
      },
    });
  }

  async getHistorique(tenantId: string, limit = 30) {
    const logs = await this.prisma.auditLog.findMany({
      where: { tenantId, action: 'WHATSAPP_ENVOI' },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
    return logs.map((log) => convertDecimalToNumber(log));
  }

  private prenomClient(client: { responsable?: string | null; nom: string }) {
    const source = (client.responsable || client.nom || '').trim();
    const premier = source.split(/\s+/)[0] || 'cher client';
    return premier.charAt(0).toUpperCase() + premier.slice(1).toLowerCase();
  }

  private normaliserTelephone(tel?: string | null) {
    if (!tel) return null;
    let chiffres = String(tel).replace(/\D/g, '');
    if (chiffres.startsWith('00')) chiffres = chiffres.slice(2);
    if (chiffres.startsWith('225')) return chiffres;
    if (chiffres.startsWith('0')) return `225${chiffres}`;
    if (chiffres.length === 9) return `225${chiffres}`;
    return chiffres.length >= 8 ? `225${chiffres}` : null;
  }

  private formatDate(date: Date | string) {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(date));
  }

  private formatMontant(valeur: number) {
    return Math.round(Number(valeur || 0)).toLocaleString('fr-FR');
  }

  private dansNJours(n: number) {
    const date = new Date();
    date.setDate(date.getDate() + n);
    return date;
  }
}
