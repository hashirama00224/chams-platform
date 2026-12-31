import { describe, it, expect } from 'vitest';
import { formatMontant } from '../src/utils/documents';
import { construireRecuPaiement } from '../src/utils/recu';
import { PERMISSIONS, can } from '../src/config/permissions';

const commande = {
  num: 'CMD-010',
  clientNom: 'Client Test',
  total: 10000,
  montantPaye: 6000,
  paiementStatut: 'PARTIELLEMENT_PAYE',
};

const paiement = {
  id: 'abcd1234-5678-4000-8000-000000000000',
  montant: 4000,
  mode: 'WAVE',
  reference: 'WAVE-001',
  date: '2026-12-31T09:00:00.000Z',
};

describe('Reçu de paiement (Chantier 8)', () => {
  it('retourne une chaîne vide si aucun paiement n’est fourni', () => {
    expect(construireRecuPaiement(null, commande)).toBe('');
    expect(construireRecuPaiement(undefined, commande)).toBe('');
  });

  it('affiche le montant reçu, le client, la commande, le mode, la référence et le reste à payer', () => {
    const html = construireRecuPaiement(paiement, commande);
    expect(html).toContain('REÇU DE PAIEMENT');
    expect(html).toContain('Client Test');
    expect(html).toContain('CMD-010');
    expect(html).toContain('ABCD1234');
    expect(html).toContain('Wave');
    expect(html).toContain('WAVE-001');
    expect(html).toContain(`${formatMontant(4000)} FCFA`);
    expect(html).toContain(formatMontant(10000));
    expect(html).toContain(formatMontant(6000));
    // Reste à payer : 10 000 - 6 000 = 4 000 FCFA.
    expect(html).toContain(formatMontant(4000));
    expect(html).toContain('Partiellement payé');
  });

  it('gère une commande entièrement soldée et une référence absente', () => {
    const html = construireRecuPaiement(
      { ...paiement, montant: 10000, mode: 'ESPECES', reference: null },
      { ...commande, montantPaye: 10000, paiementStatut: 'PAYE_COMPTANT' },
    );
    expect(html).toContain('Espèces');
    expect(html).toContain('Payé');
    expect(html).toContain(`${formatMontant(0)} FCFA`);
    expect(html).toContain('—');
  });

  it('échappe les valeurs HTML pour éviter toute injection', () => {
    const html = construireRecuPaiement(
      { ...paiement, reference: '<script>alert(1)</script>', mode: 'AUTRE<"x">' },
      { ...commande, clientNom: '<b>Client</b>', num: 'CMD&1' },
    );
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('<b>Client</b>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;b&gt;Client&lt;/b&gt;');
    expect(html).toContain('CMD&amp;1');
  });

  it('accepte un paiement sans commande associée (montants à zéro)', () => {
    const html = construireRecuPaiement({ ...paiement, reference: 'LIBRE-1' }, null);
    expect(html).toContain('LIBRE-1');
    expect(html).toContain(`${formatMontant(4000)} FCFA`);
    expect(html).toContain('—');
  });
});

describe('Permissions des encaissements (Chantier 8)', () => {
  it('autorise le caissier à consulter le journal sans pouvoir annuler un paiement', () => {
    expect(can('CAISSIER', 'screen.encaissements')).toBe(true);
    expect(can('CAISSIER', 'paiements.annuler')).toBe(false);
  });

  it('réserve l’annulation aux rôles administrateur et comptable', () => {
    expect(PERMISSIONS['paiements.annuler']).toEqual(['SUPER_ADMIN', 'ADMIN', 'COMPTABLE']);
    expect(can('ADMIN', 'paiements.annuler')).toBe(true);
    expect(can('SUPER_ADMIN', 'paiements.annuler')).toBe(true);
    expect(can('COMPTABLE', 'paiements.annuler')).toBe(true);
    expect(can('DIRECTEUR', 'paiements.annuler')).toBe(false);
    expect(can('COMMERCIAL', 'paiements.annuler')).toBe(false);
    expect(can('CLIENT', 'paiements.annuler')).toBe(false);
  });

  it('ouvre le journal des encaissements aux administrateurs, comptables et caissiers', () => {
    expect(PERMISSIONS['screen.encaissements']).toEqual([
      'SUPER_ADMIN',
      'ADMIN',
      'DIRECTEUR',
      'COMPTABLE',
      'CAISSIER',
    ]);
    expect(can('DIRECTEUR', 'screen.encaissements')).toBe(true);
    expect(can('COMPTABLE', 'screen.encaissements')).toBe(true);
    expect(can('COMMERCIAL', 'screen.encaissements')).toBe(false);
    expect(can('CLIENT', 'screen.encaissements')).toBe(false);
  });
});
