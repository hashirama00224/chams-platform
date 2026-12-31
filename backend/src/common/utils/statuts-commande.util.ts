/**
 * Référentiel du cycle de vie des commandes (Chantier 9).
 * Source unique côté serveur : statuts valides, libellés et transitions autorisées.
 */
export const STATUTS_COMMANDE = [
  'BROUILLON',
  'EN_ATTENTE_VALIDATION',
  'VALIDEE',
  'EN_PREPARATION',
  'PARTIELLEMENT_DISPONIBLE',
  'PRETE',
  'EXPEDIEE',
  'LIVREE',
  'ANNULEE',
] as const;

export type StatutCommande = (typeof STATUTS_COMMANDE)[number];

export const LIBELLES_STATUT_COMMANDE: Record<StatutCommande, string> = {
  BROUILLON: 'Brouillon',
  EN_ATTENTE_VALIDATION: 'En attente de validation',
  VALIDEE: 'Validée',
  EN_PREPARATION: 'En préparation',
  PARTIELLEMENT_DISPONIBLE: 'Partiellement disponible',
  PRETE: 'Prête',
  EXPEDIEE: 'Expédiée',
  LIVREE: 'Livrée',
  ANNULEE: 'Annulée',
};

/**
 * Transitions autorisées (le passage au même statut est toujours accepté et sans effet).
 * - LIVREE est terminal : on ne livre pas deux fois, on n'annule pas une commande livrée.
 * - ANNULEE ne peut être réactivée qu'en attente de validation ou validée (re-réservation du stock).
 */
export const TRANSITIONS_COMMANDE: Record<StatutCommande, StatutCommande[]> = {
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

export function estStatutCommandeValide(statut: string): statut is StatutCommande {
  return (STATUTS_COMMANDE as readonly string[]).includes(statut);
}

export function libelleStatutCommande(statut: string): string {
  return LIBELLES_STATUT_COMMANDE[statut as StatutCommande] || statut;
}

export function transitionCommandeAutorisee(actuel: string, cible: string): boolean {
  if (actuel === cible) return true;
  if (!estStatutCommandeValide(actuel) || !estStatutCommandeValide(cible)) return false;
  return TRANSITIONS_COMMANDE[actuel].includes(cible);
}

export function messageTransitionRefusee(actuel: string, cible: string): string {
  if (actuel === 'LIVREE') {
    return 'Une commande livrée ne peut plus changer de statut.';
  }
  if (actuel === 'ANNULEE') {
    return `Impossible de passer une commande annulée au statut « ${libelleStatutCommande(cible)} ». Réactivez-la d’abord en attente de validation ou validée.`;
  }
  return `Transition de statut non autorisée : ${libelleStatutCommande(actuel)} → ${libelleStatutCommande(cible)}.`;
}
