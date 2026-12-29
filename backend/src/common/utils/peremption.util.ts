/**
 * Péremption des produits (Chantier 6).
 *
 * Règles communes au backend (alertes, écran Péremption, notifications,
 * tableau de bord) :
 * - PERIME    : date de péremption strictement antérieure à aujourd'hui ;
 * - PROCHE    : expire aujourd'hui ou dans les `seuilJours` prochains jours ;
 * - OK        : expire après l'horizon ;
 * - SANS_DATE : aucune date de péremption renseignée.
 *
 * Les comparaisons se font en jours calendaires UTC (Abidjan = UTC+0) pour
 * éviter toute dérive d'heure sur les dates stockées à minuit.
 */

export const SEUIL_PEREMPTION_JOURS = 30;

const MS_PAR_JOUR = 86_400_000;

export type StatutPeremption = 'PERIME' | 'PROCHE' | 'OK' | 'SANS_DATE';

export const STATUTS_PEREMPTION: StatutPeremption[] = ['PERIME', 'PROCHE', 'OK', 'SANS_DATE'];

function jourUtc(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** Nombre de jours calendaires avant la péremption (négatif si déjà périmé). */
export function joursAvantPeremption(
  datePeremption?: Date | string | null,
  reference: Date = new Date(),
): number | null {
  if (!datePeremption) return null;
  const date = datePeremption instanceof Date ? datePeremption : new Date(datePeremption);
  if (Number.isNaN(date.getTime())) return null;
  return Math.round((jourUtc(date) - jourUtc(reference)) / MS_PAR_JOUR);
}

export function statutPeremption(
  datePeremption?: Date | string | null,
  seuilJours: number = SEUIL_PEREMPTION_JOURS,
  reference: Date = new Date(),
): StatutPeremption {
  const jours = joursAvantPeremption(datePeremption, reference);
  if (jours === null) return 'SANS_DATE';
  if (jours < 0) return 'PERIME';
  if (jours <= seuilJours) return 'PROCHE';
  return 'OK';
}

/** Borne un horizon de péremption saisi par l'utilisateur (1 à 365 jours). */
export function normaliserSeuilPeremption(valeur: unknown, defaut = SEUIL_PEREMPTION_JOURS): number {
  const n = Number(valeur);
  if (!Number.isFinite(n)) return defaut;
  return Math.min(365, Math.max(1, Math.trunc(n)));
}
