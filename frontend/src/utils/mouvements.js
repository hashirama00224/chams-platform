/**
 * Libellés et conventions d'affichage des mouvements de stock.
 *
 * Les mouvements sont stockés avec leur type et une quantité dont le signe
 * peut varier selon l'origine (saisie manuelle signée, réception positive...).
 * Le sens affiché est donc déduit du type, le signe de la quantité ne servant
 * qu'aux types neutres (AJUSTEMENT, TRANSFERT).
 */

export const LIBELLES_MOUVEMENT = {
  ENTREE: 'Entrée',
  SORTIE: 'Sortie',
  AJUSTEMENT: 'Ajustement',
  RESERVATION: 'Réservation',
  LIBERATION: 'Libération',
  PERTE: 'Perte',
  TRANSFERT: 'Transfert',
};

export const CLASSES_MOUVEMENT = {
  ENTREE: 'badge-vert',
  LIBERATION: 'badge-vert',
  SORTIE: 'badge-rouge',
  PERTE: 'badge-rouge',
  RESERVATION: 'badge-or',
  AJUSTEMENT: 'badge-bleu',
  TRANSFERT: 'badge-gris',
};

export function libelleMouvement(type) {
  return LIBELLES_MOUVEMENT[type] || type || '—';
}

export function classeMouvement(type) {
  return CLASSES_MOUVEMENT[type] || 'badge-gris';
}

/** +1 pour une entrée en stock, -1 pour une sortie, selon le type du mouvement. */
export function sensMouvement(mouvement) {
  const type = String(mouvement?.type || '').toUpperCase();
  const quantite = Number(mouvement?.quantite || 0);
  switch (type) {
    case 'ENTREE':
    case 'LIBERATION':
      return quantite < 0 ? -1 : 1;
    case 'SORTIE':
    case 'PERTE':
      return -1;
    case 'RESERVATION':
      return quantite < 0 ? 1 : -1;
    case 'AJUSTEMENT':
    case 'TRANSFERT':
    default:
      return quantite < 0 ? -1 : 1;
  }
}

/** Quantité signée prête à afficher, ex. « +12 » ou « −3 ». */
export function quantiteSignee(mouvement) {
  const quantite = Math.abs(Number(mouvement?.quantite || 0));
  return `${sensMouvement(mouvement) < 0 ? '−' : '+'}${quantite}`;
}

/** Nom lisible de l'auteur d'un mouvement (« Système » si absent). */
export function nomUtilisateur(utilisateur) {
  if (!utilisateur) return 'Système';
  const nomComplet = [utilisateur.prenom, utilisateur.nom].filter(Boolean).join(' ').trim();
  return nomComplet || utilisateur.email || 'Utilisateur';
}
