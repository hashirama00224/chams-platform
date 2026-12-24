import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalArray } from '../../common/utils/decimal.util';

const ROLES_CLIENTS = ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'CAISSIER'];
const ROLES_PRODUITS = [
  'SUPER_ADMIN',
  'ADMIN',
  'DIRECTEUR',
  'COMMERCIAL',
  'COMPTABLE',
  'GESTIONNAIRE_STOCK',
  'CAISSIER',
];
const ROLES_COMMANDES = [
  'SUPER_ADMIN',
  'ADMIN',
  'DIRECTEUR',
  'COMMERCIAL',
  'COMPTABLE',
  'PREPARATEUR',
  'LIVREUR',
];
const ROLES_ACHATS = ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE', 'GESTIONNAIRE_STOCK'];

const LIMITE_PAR_SECTION = 8;

@Injectable()
export class RechercheService {
  constructor(private prisma: PrismaService) {}

  async rechercher(tenantId: string, role: string, q?: string) {
    const terme = String(q || '').trim();
    if (terme.length < 2) {
      return { q: terme, clients: [], produits: [], commandes: [], achats: [], total: 0 };
    }

    const contains = { contains: terme, mode: 'insensitive' as const };

    const [clients, produits, commandes, achats] = await Promise.all([
      ROLES_CLIENTS.includes(role)
        ? this.prisma.client.findMany({
            where: {
              tenantId,
              actif: true,
              OR: [
                { nom: contains },
                { type: contains },
                { tel: contains },
                { quartier: contains },
                { commune: contains },
              ],
            },
            select: {
              id: true,
              nom: true,
              type: true,
              quartier: true,
              commune: true,
              tel: true,
              caTotal: true,
            },
            orderBy: { nom: 'asc' },
            take: LIMITE_PAR_SECTION,
          })
        : Promise.resolve([]),
      ROLES_PRODUITS.includes(role)
        ? this.prisma.produit.findMany({
            where: {
              tenantId,
              actif: true,
              OR: [
                { nom: contains },
                { ref: contains },
                { categorie: contains },
                { fournisseur: contains },
                { codeBarres: contains },
              ],
            },
            select: {
              id: true,
              nom: true,
              ref: true,
              categorie: true,
              prixVente: true,
              stock: true,
              stockReserve: true,
              seuilAlerte: true,
            },
            orderBy: { nom: 'asc' },
            take: LIMITE_PAR_SECTION,
          })
        : Promise.resolve([]),
      ROLES_COMMANDES.includes(role)
        ? this.prisma.commande.findMany({
            where: {
              tenantId,
              OR: [{ num: contains }, { clientNom: contains }],
            },
            select: {
              id: true,
              num: true,
              date: true,
              clientNom: true,
              total: true,
              statut: true,
              paiementStatut: true,
            },
            orderBy: { date: 'desc' },
            take: LIMITE_PAR_SECTION,
          })
        : Promise.resolve([]),
      ROLES_ACHATS.includes(role)
        ? this.prisma.achat.findMany({
            where: {
              tenantId,
              OR: [{ notes: contains }, { fournisseur: { nom: contains } }],
            },
            select: {
              id: true,
              date: true,
              total: true,
              modePaiement: true,
              fournisseur: { select: { id: true, nom: true } },
              lignes: { select: { produitNom: true, qte: true } },
            },
            orderBy: { date: 'desc' },
            take: LIMITE_PAR_SECTION,
          })
        : Promise.resolve([]),
    ]);

    const resultats = {
      clients: convertDecimalArray(clients as any[]),
      produits: convertDecimalArray(produits as any[]),
      commandes: convertDecimalArray(commandes as any[]),
      achats: convertDecimalArray(achats as any[]),
    };

    const total =
      resultats.clients.length +
      resultats.produits.length +
      resultats.commandes.length +
      resultats.achats.length;

    return { q: terme, ...resultats, total };
  }
}
