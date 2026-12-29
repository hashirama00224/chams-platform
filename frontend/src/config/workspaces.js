/**
 * Espaces de travail regroupés (Chantier 2 — simplification du menu).
 *
 * Chaque espace rassemble plusieurs écrans liés sous une seule entrée de menu
 * et affiche des onglets pour passer de l'un à l'autre. Les permissions de
 * chaque onglet restent celles de la matrice config/permissions.js.
 */
export const WORKSPACES = {
  'relation-client': {
    base: '/admin/relation-client',
    tabs: [
      { to: '/admin/relation-client/score-clients', label: 'Score & classement', icon: 'star', perm: 'screen.score-clients' },
      { to: '/admin/relation-client/relances', label: 'Relances', icon: 'phone', perm: 'screen.relances' },
      { to: '/admin/relation-client/whatsapp', label: 'WhatsApp', icon: 'message', perm: 'screen.whatsapp' },
      { to: '/admin/relation-client/proposition', label: 'Proposition commerciale', icon: 'file-text', perm: 'screen.proposition' },
    ],
  },
  documents: {
    base: '/admin/documents',
    tabs: [
      { to: '/admin/documents/proformas', label: 'Factures proforma', icon: 'file-stack', perm: 'screen.proformas' },
      { to: '/admin/documents/bons-livraison', label: 'Bons de livraison', icon: 'receipt', perm: 'screen.bons-livraison' },
      { to: '/admin/documents/rapport', label: 'Rapport mensuel', icon: 'file-text', perm: 'screen.rapport' },
    ],
  },
  achats: {
    base: '/admin/achats',
    tabs: [
      { to: '/admin/achats', label: 'Achats', icon: 'clipboard', perm: 'screen.achats' },
      { to: '/admin/achats/fournisseurs', label: 'Fournisseurs', icon: 'factory', perm: 'screen.fournisseurs' },
      { to: '/admin/achats/commandes-fournisseur', label: 'Commandes fournisseur', icon: 'truck', perm: 'screen.approvisionnements' },
      { to: '/admin/achats/mouvements-stock', label: 'Mouvements de stock', icon: 'activity', perm: 'screen.mouvements-stock' },
      { to: '/admin/achats/inventaires', label: 'Inventaires', icon: 'clipboard', perm: 'screen.inventaires' },
      { to: '/admin/achats/peremption', label: 'Péremption', icon: 'calendar', perm: 'screen.peremption' },
      { to: '/admin/achats/prevision-stock', label: 'Prévision de stock', icon: 'sparkles', perm: 'screen.prevision-stock' },
    ],
  },
  livraisons: {
    base: '/admin/livraisons',
    tabs: [
      { to: '/admin/livraisons', label: 'Livraisons', icon: 'truck', perm: 'screen.livraisons' },
      { to: '/admin/livraisons/tournees', label: 'Mes tournées', icon: 'map', perm: 'screen.tournees' },
    ],
  },
  comptabilite: {
    base: '/admin/comptabilite',
    tabs: [
      { to: '/admin/comptabilite', label: 'Balance & résultat', icon: 'book', perm: 'screen.comptabilite' },
      { to: '/admin/comptabilite/ecritures', label: 'Écritures', icon: 'pencil', perm: 'screen.ecritures' },
      { to: '/admin/comptabilite/grand-livre', label: 'Grand livre', icon: 'book', perm: 'screen.grand-livre' },
      { to: '/admin/comptabilite/bilan', label: 'Bilan', icon: 'chart-bar', perm: 'screen.bilan' },
    ],
  },
};
