// Types partagés entre frontend et backend — Chams Entreprise Groups

export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  DIRECTEUR = 'DIRECTEUR',
  COMMERCIAL = 'COMMERCIAL',
  COMPTABLE = 'COMPTABLE',
  GESTIONNAIRE_STOCK = 'GESTIONNAIRE_STOCK',
  CAISSIER = 'CAISSIER',
  PREPARATEUR = 'PREPARATEUR',
  LIVREUR = 'LIVREUR',
  CLIENT = 'CLIENT',
}

export enum StatutCommande {
  BROUILLON = 'BROUILLON',
  EN_ATTENTE_VALIDATION = 'EN_ATTENTE_VALIDATION',
  VALIDEE = 'VALIDEE',
  EN_PREPARATION = 'EN_PREPARATION',
  PARTIELLEMENT_DISPONIBLE = 'PARTIELLEMENT_DISPONIBLE',
  PRETE = 'PRETE',
  EXPEDIEE = 'EXPEDIEE',
  LIVREE = 'LIVREE',
  ANNULEE = 'ANNULEE',
}

export enum StatutPaiement {
  PAYE_COMPTANT = 'PAYE_COMPTANT',
  NON_PAYE = 'NON_PAYE',
  PARTIELLEMENT_PAYE = 'PARTIELLEMENT_PAYE',
}

export enum ModePaiement {
  ESPECES = 'ESPECES',
  ORANGE_MONEY = 'ORANGE_MONEY',
  WAVE = 'WAVE',
  MTN_MONEY = 'MTN_MONEY',
  VIREMENT = 'VIREMENT',
  CREDIT = 'CREDIT',
  CHEQUE = 'CHEQUE',
}

export enum MouvementType {
  ENTREE = 'ENTREE',
  SORTIE = 'SORTIE',
  AJUSTEMENT = 'AJUSTEMENT',
  RESERVATION = 'RESERVATION',
  LIBERATION = 'LIBERATION',
  PERTE = 'PERTE',
  TRANSFERT = 'TRANSFERT',
}

export enum StatutLivraison {
  PLANIFIEE = 'PLANIFIEE',
  EN_COURS = 'EN_COURS',
  TERMINEE = 'TERMINEE',
  ANNULEE = 'ANNULEE',
}

export enum StatutProforma {
  EN_ATTENTE = 'EN_ATTENTE',
  ACCEPTEE = 'ACCEPTEE',
  REFUSEE = 'REFUSEE',
  EXPIREE = 'EXPIREE',
}

// Interfaces
export interface Tenant {
  id: string;
  nom: string;
  slug: string;
  actif: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  tenantId: string;
  email: string;
  nom: string;
  prenom: string;
  role: Role;
  clientId?: string;
  actif: boolean;
  lastLogin?: string;
  createdAt: string;
}

export interface Client {
  id: string;
  tenantId: string;
  nom: string;
  type: string;
  quartier?: string;
  commune?: string;
  tel?: string;
  responsable?: string;
  adresse?: string;
  notes?: string;
  remise: number;
  delaiPaiement: number;
  plafondCredit: number;
  caTotal: number;
  lastPurchase?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Produit {
  id: string;
  tenantId: string;
  nom: string;
  categorie: string;
  ref?: string;
  codeBarres?: string;
  prixAchatHT: number;
  tvaAchat: boolean;
  airsi: boolean;
  prixAchat: number;
  prixAchatFacture: number;
  prixVenteHT: number;
  tvaVente: boolean;
  prixVente: number;
  prixGros?: number;
  marge: number;
  stock: number;
  stockReserve: number;
  seuilAlerte: number;
  stockMin: number;
  stockMax: number;
  fournisseur?: string;
  unite?: string;
  datePeremption?: string;
  numeroLot?: string;
  actif: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LigneCommande {
  id: string;
  commandeId: string;
  produitId: string;
  produitNom: string;
  qte: number;
  prixUnit: number;
  prixAchat: number;
  typePrix?: string;
}

export interface Commande {
  id: string;
  tenantId: string;
  num: string;
  clientId: string;
  clientNom: string;
  date: string;
  lignes: LigneCommande[];
  subtotal: number;
  remise: number;
  total: number;
  statut: StatutCommande;
  paiementStatut: StatutPaiement;
  montantPaye: number;
  echeance?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
  };
  error?: {
    code: string;
    message: string;
    details?: unknown[];
  };
}
