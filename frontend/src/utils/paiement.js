/**
 * Utilitaires de paiement des commandes (Chantier 7).
 *
 * Source unique côté frontend pour les libellés, badges, modes de paiement
 * et calculs de reste à payer. Les statuts proviennent de l'enum Prisma
 * StatutPaiement : NON_PAYE, PARTIELLEMENT_PAYE, PAYE_COMPTANT.
 */

export const STATUTS_PAIEMENT = {
  NON_PAYE: { label: 'Non payé', badge: 'badge-rouge' },
  PARTIELLEMENT_PAYE: { label: 'Partiellement payé', badge: 'badge-or' },
  PAYE_COMPTANT: { label: 'Payé', badge: 'badge-vert' },
};

// Alias hérités (anciens libellés éventuellement présents dans des données existantes).
const ALIAS_STATUTS = {
  PARTIEL: 'PARTIELLEMENT_PAYE',
  PAYE: 'PAYE_COMPTANT',
};

export const MODES_PAIEMENT = [
  { value: 'ESPECES', label: 'Espèces' },
  { value: 'ORANGE_MONEY', label: 'Orange Money' },
  { value: 'WAVE', label: 'Wave' },
  { value: 'MTN_MONEY', label: 'MTN Money' },
  { value: 'VIREMENT', label: 'Virement' },
  { value: 'CHEQUE', label: 'Chèque' },
  { value: 'CREDIT', label: 'Crédit' },
];

export function normaliserStatutPaiement(statut) {
  const cle = String(statut || '').trim().toUpperCase();
  return ALIAS_STATUTS[cle] || cle;
}

export function paiementLabel(statut) {
  const cle = normaliserStatutPaiement(statut);
  return STATUTS_PAIEMENT[cle]?.label || statut || 'Non payé';
}

export function paiementBadge(statut) {
  const cle = normaliserStatutPaiement(statut);
  return STATUTS_PAIEMENT[cle]?.badge || 'badge-gris';
}

export function modePaiementLabel(mode) {
  const trouve = MODES_PAIEMENT.find((m) => m.value === mode);
  return trouve ? trouve.label : mode || '—';
}

function nombre(valeur) {
  const n = Number(valeur);
  return Number.isFinite(n) ? n : 0;
}

/** Reste à payer en FCFA (entier, jamais négatif). */
export function resteAPayer(commande) {
  if (!commande) return 0;
  return Math.max(0, Math.round(nombre(commande.total) - nombre(commande.montantPaye)));
}

export function estEntierementPayee(commande) {
  if (!commande) return false;
  return normaliserStatutPaiement(commande.paiementStatut) === 'PAYE_COMPTANT' || resteAPayer(commande) <= 0;
}

/** Une commande annulée ou déjà soldée ne peut plus être encaissée. */
export function peutEncaisser(commande) {
  if (!commande) return false;
  if (String(commande.statut || '').toUpperCase() === 'ANNULEE') return false;
  return resteAPayer(commande) > 0;
}

/**
 * Valide le montant saisi pour un encaissement partiel ou total.
 * Retourne { valide, erreur, montant, reste, nouveauReste }.
 */
export function validerMontantPaiement(valeur, commande) {
  const reste = resteAPayer(commande);
  if (reste <= 0) {
    return {
      valide: false,
      erreur: 'La commande est déjà entièrement payée.',
      montant: 0,
      reste,
      nouveauReste: 0,
    };
  }

  const montant = Number(valeur);
  if (!Number.isFinite(montant) || !Number.isInteger(montant) || montant <= 0) {
    return {
      valide: false,
      erreur: 'Saisissez un montant entier positif en FCFA.',
      montant: 0,
      reste,
      nouveauReste: reste,
    };
  }
  if (montant > reste) {
    return {
      valide: false,
      erreur: `Le montant saisi dépasse le reste à payer (${reste.toLocaleString('fr-FR')} FCFA).`,
      montant,
      reste,
      nouveauReste: reste,
    };
  }

  return { valide: true, erreur: '', montant, reste, nouveauReste: reste - montant };
}
