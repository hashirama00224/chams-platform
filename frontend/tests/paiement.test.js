import { describe, it, expect } from 'vitest';
import {
  STATUTS_PAIEMENT,
  MODES_PAIEMENT,
  normaliserStatutPaiement,
  paiementLabel,
  paiementBadge,
  modePaiementLabel,
  resteAPayer,
  estEntierementPayee,
  peutEncaisser,
  validerMontantPaiement,
} from '../src/utils/paiement';

describe('Paiement des commandes - libellés et badges', () => {
  it('expose les trois statuts de paiement avec un libellé français et un badge', () => {
    expect(Object.keys(STATUTS_PAIEMENT).sort()).toEqual(['NON_PAYE', 'PARTIELLEMENT_PAYE', 'PAYE_COMPTANT']);
    expect(paiementLabel('NON_PAYE')).toBe('Non payé');
    expect(paiementLabel('PARTIELLEMENT_PAYE')).toBe('Partiellement payé');
    expect(paiementLabel('PAYE_COMPTANT')).toBe('Payé');
    expect(paiementBadge('NON_PAYE')).toBe('badge-rouge');
    expect(paiementBadge('PARTIELLEMENT_PAYE')).toBe('badge-or');
    expect(paiementBadge('PAYE_COMPTANT')).toBe('badge-vert');
  });

  it('tolère les alias hérités et les statuts inconnus', () => {
    expect(normaliserStatutPaiement('PAYE')).toBe('PAYE_COMPTANT');
    expect(normaliserStatutPaiement('partiel')).toBe('PARTIELLEMENT_PAYE');
    expect(paiementLabel('PAYE')).toBe('Payé');
    expect(paiementLabel('PARTIEL')).toBe('Partiellement payé');
    expect(paiementLabel('AUTRE')).toBe('AUTRE');
    expect(paiementLabel('')).toBe('Non payé');
    expect(paiementBadge('AUTRE')).toBe('badge-gris');
  });

  it('liste les modes de paiement acceptés par le backend avec un libellé lisible', () => {
    const valeurs = MODES_PAIEMENT.map((m) => m.value);
    expect(valeurs).toEqual(['ESPECES', 'ORANGE_MONEY', 'WAVE', 'MTN_MONEY', 'VIREMENT', 'CHEQUE', 'CREDIT']);
    expect(modePaiementLabel('WAVE')).toBe('Wave');
    expect(modePaiementLabel('ORANGE_MONEY')).toBe('Orange Money');
    expect(modePaiementLabel('INCONNU')).toBe('INCONNU');
    expect(modePaiementLabel(null)).toBe('—');
  });
});

describe('Paiement des commandes - reste à payer et encaissement', () => {
  it('calcule le reste à payer sans jamais le rendre négatif', () => {
    expect(resteAPayer({ total: 10000, montantPaye: 0 })).toBe(10000);
    expect(resteAPayer({ total: 10000, montantPaye: 4000 })).toBe(6000);
    expect(resteAPayer({ total: '10000', montantPaye: '4000' })).toBe(6000);
    expect(resteAPayer({ total: 10000, montantPaye: 12000 })).toBe(0);
    expect(resteAPayer({ total: 10000 })).toBe(10000);
    expect(resteAPayer(null)).toBe(0);
  });

  it('détermine si une commande est entièrement payée', () => {
    expect(estEntierementPayee({ total: 10000, montantPaye: 10000, paiementStatut: 'PAYE_COMPTANT' })).toBe(true);
    expect(estEntierementPayee({ total: 10000, montantPaye: 10000, paiementStatut: 'NON_PAYE' })).toBe(true);
    expect(estEntierementPayee({ total: 10000, montantPaye: 4000, paiementStatut: 'PARTIELLEMENT_PAYE' })).toBe(false);
    expect(estEntierementPayee({ total: 0, montantPaye: 0, paiementStatut: 'PAYE_COMPTANT' })).toBe(true);
    expect(estEntierementPayee(null)).toBe(false);
  });

  it('autorise l\'encaissement uniquement sur une commande non annulée avec un reste à payer', () => {
    expect(peutEncaisser({ total: 10000, montantPaye: 0, statut: 'VALIDEE' })).toBe(true);
    expect(peutEncaisser({ total: 10000, montantPaye: 4000, statut: 'LIVREE' })).toBe(true);
    expect(peutEncaisser({ total: 10000, montantPaye: 10000, statut: 'LIVREE' })).toBe(false);
    expect(peutEncaisser({ total: 10000, montantPaye: 0, statut: 'ANNULEE' })).toBe(false);
    expect(peutEncaisser(null)).toBe(false);
  });

  it('valide le montant d\'un encaissement partiel ou total', () => {
    const commande = { total: 10000, montantPaye: 4000, statut: 'VALIDEE' };

    const partiel = validerMontantPaiement('1500', commande);
    expect(partiel).toEqual({ valide: true, erreur: '', montant: 1500, reste: 6000, nouveauReste: 4500 });

    const solde = validerMontantPaiement(6000, commande);
    expect(solde).toEqual({ valide: true, erreur: '', montant: 6000, reste: 6000, nouveauReste: 0 });

    for (const invalide of ['', null, 'abc', 0, -500, 12.5]) {
      const res = validerMontantPaiement(invalide, commande);
      expect(res.valide, String(invalide)).toBe(false);
      expect(res.erreur).toContain('entier positif');
    }

    const trop = validerMontantPaiement(6001, commande);
    expect(trop.valide).toBe(false);
    expect(trop.erreur).toContain('dépasse le reste à payer');
    expect(trop.erreur).toContain('6');
  });

  it('refuse tout encaissement sur une commande déjà soldée', () => {
    const res = validerMontantPaiement(100, { total: 10000, montantPaye: 10000, statut: 'LIVREE' });
    expect(res.valide).toBe(false);
    expect(res.erreur).toContain('déjà entièrement payée');
  });
});
