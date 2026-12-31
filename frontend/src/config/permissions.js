/**
 * Matrice unique des permissions (écrans + actions).
 *
 * Source de vérité côté frontend : le menu (AdminLayout), les routes (router)
 * et les boutons des vues consomment tous ces capacités. Les listes de rôles
 * reproduisent exactement les @Roles des contrôleurs NestJS correspondants.
 */

export const ADMIN = ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR'];

export const STAFF = [
  'SUPER_ADMIN',
  'ADMIN',
  'DIRECTEUR',
  'COMMERCIAL',
  'COMPTABLE',
  'GESTIONNAIRE_STOCK',
  'CAISSIER',
  'PREPARATEUR',
  'LIVREUR',
];

export const PERMISSIONS = {
  // ---------- Écrans (menu + routes) ----------
  'screen.dashboard': [...ADMIN, 'COMPTABLE'],
  'screen.clients': [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'CAISSIER'],
  'screen.produits': [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER'],
  'screen.commandes': [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'CAISSIER', 'PREPARATEUR', 'LIVREUR'],
  'screen.fournisseurs': [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'],
  'screen.achats': [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'],
  'screen.approvisionnements': [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'],
  'screen.mouvements-stock': [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'],
  'screen.inventaires': [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'],
  'screen.peremption': [...ADMIN, 'COMPTABLE', 'GESTIONNAIRE_STOCK'],
  'screen.livraisons': [...ADMIN, 'COMMERCIAL', 'PREPARATEUR', 'LIVREUR'],
  'screen.tournees': [...ADMIN, 'PREPARATEUR', 'LIVREUR'],
  'screen.rapport': [...ADMIN, 'COMMERCIAL', 'COMPTABLE'],
  'screen.bons-livraison': [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'PREPARATEUR', 'LIVREUR'],
  'screen.proformas': [...ADMIN, 'COMMERCIAL'],
  'screen.proposition': [...ADMIN, 'COMMERCIAL'],
  'screen.whatsapp': [...ADMIN, 'COMMERCIAL', 'COMPTABLE'],
  'screen.finances': [...ADMIN, 'COMPTABLE'],
  'screen.tresorerie': [...ADMIN, 'COMPTABLE', 'CAISSIER'],
  'screen.encaissements': [...ADMIN, 'COMPTABLE', 'CAISSIER'],
  'screen.comptabilite': [...ADMIN, 'COMPTABLE'],
  'screen.ecritures': [...ADMIN, 'COMPTABLE'],
  'screen.grand-livre': [...ADMIN, 'COMPTABLE'],
  'screen.bilan': [...ADMIN, 'COMPTABLE'],
  'screen.alertes': [...ADMIN, 'GESTIONNAIRE_STOCK'],
  'screen.notifications': [...ADMIN, 'COMMERCIAL'],
  'screen.suggestions': [...ADMIN],
  'screen.recherche': [...STAFF],
  'screen.exports': [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK'],
  'screen.score-clients': [...ADMIN, 'COMMERCIAL'],
  'screen.prevision-stock': [...ADMIN],
  'screen.objectif': [...ADMIN],
  'screen.relances': [...ADMIN, 'COMMERCIAL'],
  'screen.utilisateurs': [...ADMIN],
  'screen.parametres': [
    ...ADMIN,
    'COMMERCIAL',
    'COMPTABLE',
    'GESTIONNAIRE_STOCK',
    'CAISSIER',
    'PREPARATEUR',
    'LIVREUR',
  ],
  'screen.mon-compte': [...STAFF],
  // Espaces regroupés (menu à onglets — Chantier 2) : union des rôles des onglets.
  'screen.relation-client': [...ADMIN, 'COMMERCIAL', 'COMPTABLE'],
  'screen.documents': [...ADMIN, 'COMMERCIAL', 'COMPTABLE', 'PREPARATEUR', 'LIVREUR'],

  // ---------- Actions métier ----------
  'clients.create': ['SUPER_ADMIN', 'ADMIN', 'COMMERCIAL'],
  'clients.edit': ['SUPER_ADMIN', 'ADMIN', 'COMMERCIAL'],
  'clients.delete': ['SUPER_ADMIN', 'ADMIN'],

  'produits.create': ['SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK'],
  'produits.edit': ['SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK'],
  'produits.delete': ['SUPER_ADMIN', 'ADMIN'],
  'produits.stock': ['SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK', 'CAISSIER'],
  'produits.alertes': ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL', 'COMPTABLE', 'GESTIONNAIRE_STOCK', 'CAISSIER'],

  'commandes.statut': ['SUPER_ADMIN', 'ADMIN', 'COMMERCIAL', 'PREPARATEUR', 'LIVREUR'],
  'commandes.paiement': ['SUPER_ADMIN', 'ADMIN', 'COMPTABLE', 'CAISSIER'],
  'paiements.annuler': ['SUPER_ADMIN', 'ADMIN', 'COMPTABLE'],
  'commandes.delete': ['SUPER_ADMIN', 'ADMIN'],

  'fournisseurs.create': ['SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK'],
  'fournisseurs.edit': ['SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK'],
  'fournisseurs.delete': ['SUPER_ADMIN', 'ADMIN'],

  'achats.create': ['SUPER_ADMIN', 'ADMIN', 'GESTIONNAIRE_STOCK'],
  'achats.delete': ['SUPER_ADMIN', 'ADMIN'],
  'inventaires.gerer': ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'GESTIONNAIRE_STOCK'],
  'approvisionnements.generer': ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'GESTIONNAIRE_STOCK'],
  'approvisionnements.recevoir': ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'GESTIONNAIRE_STOCK'],
  'imports.csv': [...ADMIN],

  'livraisons.create': ['SUPER_ADMIN', 'ADMIN', 'PREPARATEUR'],
  'livraisons.terminer': ['SUPER_ADMIN', 'ADMIN', 'LIVREUR'],

  'utilisateurs.gerer': ['SUPER_ADMIN', 'ADMIN'],
  'utilisateurs.inscriptions': ['SUPER_ADMIN', 'ADMIN'],

  'tresorerie.situation': ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE'],
  'finances.creances': ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMPTABLE'],

  'notifications.generer': ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR'],
  'notifications.creer': ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL'],

  'parametres.modifier': [...ADMIN],
  'objectifs.modifier': [...ADMIN],

  'proformas.gerer': ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL'],
  'proformas.supprimer': [...ADMIN],

  'ecritures.gerer': ['SUPER_ADMIN', 'ADMIN', 'COMPTABLE'],

  'whatsapp.envoyer': [...ADMIN, 'COMMERCIAL', 'COMPTABLE'],
};

/** Vrai si le rôle possède la permission demandée. */
export function can(role, permission) {
  const roles = PERMISSIONS[permission];
  return Array.isArray(roles) && roles.includes(role);
}

/** Vrai si le rôle possède au moins une des permissions demandées. */
export function canAny(role, ...permissions) {
  return permissions.some((permission) => can(role, permission));
}

/** Liste des rôles autorisés pour une permission (utilisable dans meta.roles). */
export function rolesFor(permission) {
  return [...(PERMISSIONS[permission] || [])];
}
