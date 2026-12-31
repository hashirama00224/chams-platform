/**
 * Cycle de vie des commandes (Chantier 9).
 *
 * Miroir frontend de backend/src/common/utils/statuts-commande.util.ts :
 * statuts valides, libellés, badges et transitions autorisées. Le serveur reste
 * la référence (il refuse toute transition non autorisée) ; ces helpers servent
 * uniquement à n'afficher que les actions réellement possibles.
 */

export const STATUTS_COMMANDE = {
  BROUILLON: { label: 'Brouillon', badge: 'badge-gris' },
  EN_ATTENTE_VALIDATION: { label: 'En attente de validation', badge: 'badge-or' },
  VALIDEE: { label: 'Validée', badge: 'badge-bleu' },
  EN_PREPARATION: { label: 'En préparation', badge: 'badge-or' },
  PARTIELLEMENT_DISPONIBLE: { label: 'Partiellement disponible', badge: 'badge-or' },
  PRETE: { label: 'Prête', badge: 'badge-bleu' },
  EXPEDIEE: { label: 'Expédiée', badge: 'badge-bleu' },
  LIVREE: { label: 'Livrée', badge: 'badge-vert' },
  ANNULEE: { label: 'Annulée', badge: 'badge-rouge' },
};

/** Transitions autorisées (identique au backend). */
export const TRANSITIONS_COMMANDE = {
  BROUILLON: ['EN_ATTENTE_VALIDATION', 'VALIDEE', 'ANNULEE'],
  EN_ATTENTE_VALIDATION: ['VALIDEE', 'EN_PREPARATION', 'PRETE', 'EXPEDIEE', 'LIVREE', 'ANNULEE'],
  VALIDEE: ['EN_PREPARATION', 'PARTIELLEMENT_DISPONIBLE', 'PRETE', 'EXPEDIEE', 'LIVREE', 'ANNULEE'],
  EN_PREPARATION: ['PARTIELLEMENT_DISPONIBLE', 'PRETE', 'EXPEDIEE', 'LIVREE', 'ANNULEE'],
  PARTIELLEMENT_DISPONIBLE: ['PRETE', 'EXPEDIEE', 'LIVREE', 'ANNULEE'],
  PRETE: ['EXPEDIEE', 'LIVREE', 'ANNULEE'],
  EXPEDIEE: ['LIVREE', 'ANNULEE'],
  LIVREE: [],
  ANNULEE: ['EN_ATTENTE_VALIDATION', 'VALIDEE'],
};

export function normaliserStatutCommande(statut) {
  return String(statut || '').trim().toUpperCase();
}

export function estStatutCommandeValide(statut) {
  return Object.prototype.hasOwnProperty.call(STATUTS_COMMANDE, normaliserStatutCommande(statut));
}

export function statutLabel(statut) {
  const cle = normaliserStatutCommande(statut);
  return STATUTS_COMMANDE[cle]?.label || statut || '—';
}

export function statutBadge(statut) {
  const cle = normaliserStatutCommande(statut);
  return STATUTS_COMMANDE[cle]?.badge || 'badge-gris';
}

/** Vrai si la commande peut passer de `actuel` à `cible` (hors passage sans effet au même statut). */
export function transitionDisponible(actuel, cible) {
  const a = normaliserStatutCommande(actuel);
  const c = normaliserStatutCommande(cible);
  if (!estStatutCommandeValide(a) || !estStatutCommandeValide(c)) return false;
  if (a === c) return false;
  return TRANSITIONS_COMMANDE[a].includes(c);
}

/**
 * Une commande peut être ajoutée à une tournée si elle n'est ni brouillon,
 * ni livrée, ni annulée (les autres statuts sont expédiables ou déjà expédiés).
 */
export function statutEligibleLivraison(statut) {
  const s = normaliserStatutCommande(statut);
  return estStatutCommandeValide(s) && !['BROUILLON', 'LIVREE', 'ANNULEE'].includes(s);
}

/** Une tournée ne peut être clôturée que si elle est planifiée ou en cours. */
export function statutLivraisonTerminable(statut) {
  const s = normaliserStatutCommande(statut);
  return s === 'PLANIFIEE' || s === 'EN_COURS';
}
