import { describe, it, expect } from 'vitest';
import {
  STATUTS_COMMANDE,
  TRANSITIONS_COMMANDE,
  normaliserStatutCommande,
  estStatutCommandeValide,
  statutLabel,
  statutBadge,
  transitionDisponible,
  statutEligibleLivraison,
  statutLivraisonTerminable,
} from '../src/utils/statuts';

describe('Cycle de vie des commandes - statuts et libellés', () => {
  it('expose les neuf statuts de commande avec un libellé français et un badge', () => {
    expect(Object.keys(STATUTS_COMMANDE)).toEqual([
      'BROUILLON',
      'EN_ATTENTE_VALIDATION',
      'VALIDEE',
      'EN_PREPARATION',
      'PARTIELLEMENT_DISPONIBLE',
      'PRETE',
      'EXPEDIEE',
      'LIVREE',
      'ANNULEE',
    ]);
    expect(statutLabel('EN_ATTENTE_VALIDATION')).toBe('En attente de validation');
    expect(statutLabel('PARTIELLEMENT_DISPONIBLE')).toBe('Partiellement disponible');
    expect(statutLabel('LIVREE')).toBe('Livrée');
    expect(statutBadge('LIVREE')).toBe('badge-vert');
    expect(statutBadge('ANNULEE')).toBe('badge-rouge');
    expect(statutBadge('VALIDEE')).toBe('badge-bleu');
    expect(statutBadge('BROUILLON')).toBe('badge-gris');
  });

  it('normalise les statuts et tolère les valeurs inconnues', () => {
    expect(normaliserStatutCommande(' livree ')).toBe('LIVREE');
    expect(estStatutCommandeValide('PRETE')).toBe(true);
    expect(estStatutCommandeValide('INCONNU')).toBe(false);
    expect(statutLabel('INCONNU')).toBe('INCONNU');
    expect(statutLabel('')).toBe('—');
    expect(statutBadge('INCONNU')).toBe('badge-gris');
  });
});

describe('Cycle de vie des commandes - transitions autorisées', () => {
  it('autorise le parcours normal jusqu’à la livraison', () => {
    expect(transitionDisponible('EN_ATTENTE_VALIDATION', 'VALIDEE')).toBe(true);
    expect(transitionDisponible('VALIDEE', 'EN_PREPARATION')).toBe(true);
    expect(transitionDisponible('EN_PREPARATION', 'PRETE')).toBe(true);
    expect(transitionDisponible('PRETE', 'EXPEDIEE')).toBe(true);
    expect(transitionDisponible('EXPEDIEE', 'LIVREE')).toBe(true);
    expect(transitionDisponible('EN_ATTENTE_VALIDATION', 'LIVREE')).toBe(true);
  });

  it('autorise l’annulation tant que la commande n’est pas livrée', () => {
    expect(transitionDisponible('EN_ATTENTE_VALIDATION', 'ANNULEE')).toBe(true);
    expect(transitionDisponible('VALIDEE', 'ANNULEE')).toBe(true);
    expect(transitionDisponible('EXPEDIEE', 'ANNULEE')).toBe(true);
  });

  it('refuse toute sortie de LIVREE (pas de double livraison ni d’annulation)', () => {
    for (const cible of Object.keys(STATUTS_COMMANDE)) {
      expect(transitionDisponible('LIVREE', cible)).toBe(false);
    }
    expect(TRANSITIONS_COMMANDE.LIVREE).toEqual([]);
  });

  it('refuse les retours en arrière et les sauts incohérents', () => {
    expect(transitionDisponible('LIVREE', 'ANNULEE')).toBe(false);
    expect(transitionDisponible('ANNULEE', 'LIVREE')).toBe(false);
    expect(transitionDisponible('ANNULEE', 'EXPEDIEE')).toBe(false);
    expect(transitionDisponible('BROUILLON', 'EXPEDIEE')).toBe(false);
    expect(transitionDisponible('BROUILLON', 'LIVREE')).toBe(false);
    expect(transitionDisponible('VALIDEE', 'EN_ATTENTE_VALIDATION')).toBe(false);
    expect(transitionDisponible('PRETE', 'EN_PREPARATION')).toBe(false);
    expect(transitionDisponible('INCONNU', 'LIVREE')).toBe(false);
    expect(transitionDisponible('EN_ATTENTE_VALIDATION', 'INCONNU')).toBe(false);
  });

  it('ne propose pas de transition sans effet vers le même statut', () => {
    for (const statut of Object.keys(STATUTS_COMMANDE)) {
      expect(transitionDisponible(statut, statut)).toBe(false);
    }
  });

  it('autorise la réactivation d’une commande annulée uniquement vers l’attente ou la validation', () => {
    expect(transitionDisponible('ANNULEE', 'VALIDEE')).toBe(true);
    expect(transitionDisponible('ANNULEE', 'EN_ATTENTE_VALIDATION')).toBe(true);
    expect(transitionDisponible('ANNULEE', 'ANNULEE')).toBe(false);
  });
});

describe('Cycle de vie des commandes - éligibilité tournées', () => {
  it('n’accepte dans une tournée que les commandes non brouillon, non livrées et non annulées', () => {
    expect(statutEligibleLivraison('EN_ATTENTE_VALIDATION')).toBe(true);
    expect(statutEligibleLivraison('VALIDEE')).toBe(true);
    expect(statutEligibleLivraison('EN_PREPARATION')).toBe(true);
    expect(statutEligibleLivraison('PARTIELLEMENT_DISPONIBLE')).toBe(true);
    expect(statutEligibleLivraison('PRETE')).toBe(true);
    expect(statutEligibleLivraison('EXPEDIEE')).toBe(true);
    expect(statutEligibleLivraison('BROUILLON')).toBe(false);
    expect(statutEligibleLivraison('LIVREE')).toBe(false);
    expect(statutEligibleLivraison('ANNULEE')).toBe(false);
    expect(statutEligibleLivraison('')).toBe(false);
    expect(statutEligibleLivraison('INCONNU')).toBe(false);
  });

  it('ne peut terminer qu’une tournée planifiée ou en cours', () => {
    expect(statutLivraisonTerminable('PLANIFIEE')).toBe(true);
    expect(statutLivraisonTerminable('EN_COURS')).toBe(true);
    expect(statutLivraisonTerminable('TERMINEE')).toBe(false);
    expect(statutLivraisonTerminable('ANNULEE')).toBe(false);
    expect(statutLivraisonTerminable('')).toBe(false);
  });
});
