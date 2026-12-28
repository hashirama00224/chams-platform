import { describe, it, expect } from 'vitest';
import {
  estCommandeFournisseur,
  numeroAchat,
  statutReception,
  titreDocumentAchat,
  construireDocumentAchat,
} from '../src/utils/documentsAchat.js';

const ACHAT_MANUEL = {
  id: 'abcdef12-3456-7890-abcd-ef1234567890',
  date: '2026-12-20T10:00:00.000Z',
  modePaiement: 'ESPECES',
  notes: 'Achat de réassort',
  total: 15000,
  estApprovisionnement: false,
  fournisseur: { nom: 'Grossiste <CI>', telephone: '0700000000', email: 'g@example.ci' },
  lignes: [
    {
      id: 'l1',
      produitId: 'p1',
      produitNom: 'Déodorant <b>X</b>',
      qte: 10,
      qteRecue: 0,
      prixUnit: 1500,
      produit: { nom: 'Déodorant <b>X</b>', ref: 'REF-1' },
    },
  ],
};

const ACHAT_APPRO = {
  id: '12345678-aaaa-bbbb-cccc-ddddeeeeffff',
  date: '2026-12-21T10:00:00.000Z',
  modePaiement: 'CREDIT',
  notes: 'Commande automatique Grossiste — stock sous seuil',
  total: 12000,
  estApprovisionnement: true,
  fournisseur: { nom: 'Fournisseur Test' },
  lignes: [
    { id: 'l1', produitId: 'p1', produitNom: 'Savon', qte: 10, qteRecue: 4, prixUnit: 1200, produit: { nom: 'Savon', ref: 'SAV' } },
    { id: 'l2', produitId: 'p2', produitNom: 'Gel', qte: 5, qteRecue: 5, prixUnit: 0, produit: null },
  ],
};

// Intl insère des espaces insécables (étroites ou non) dans les montants.
const sansEspacesFins = (html) => String(html).replace(/[\u00A0\u202F]/g, ' ');

const ENTREPRISE = {
  nomEntreprise: 'Chams & Co',
  slogan: 'Distribution',
  adresse: 'Abidjan',
  telephone: '+225 07 00 00 00 00',
  email: 'contact@chams.ci',
  rccm: 'CI-ABJ-2020',
  compteContribuable: '1234567 A',
  logoUrl: 'https://cdn.example.com/logo.png',
};

describe('Documents d’achat — détection et statut', () => {
  it('distingue achat manuel et commande fournisseur générée', () => {
    expect(estCommandeFournisseur(ACHAT_MANUEL)).toBe(false);
    expect(estCommandeFournisseur(ACHAT_APPRO)).toBe(true);
    expect(estCommandeFournisseur({ estApprovisionnement: true })).toBe(true);
    expect(estCommandeFournisseur({ notes: 'Commande générée automatiquement X' })).toBe(true);
    expect(estCommandeFournisseur(null)).toBe(false);
  });

  it('numérote un achat avec le début de son identifiant', () => {
    expect(numeroAchat(ACHAT_MANUEL)).toBe('ABCDEF12');
    expect(numeroAchat({})).toBe('—');
    expect(numeroAchat(null)).toBe('—');
  });

  it('calcule le statut de réception', () => {
    expect(statutReception({ lignes: [] })).toMatchObject({ code: 'EN_ATTENTE', commandees: 0, recues: 0 });
    expect(
      statutReception({ lignes: [{ qte: 10, qteRecue: 0 }] }),
    ).toMatchObject({ code: 'EN_ATTENTE', libelle: 'À réceptionner', restantes: 10 });
    expect(
      statutReception({ lignes: [{ qte: 10, qteRecue: 4 }, { qte: 5, qteRecue: 5 }] }),
    ).toMatchObject({ code: 'PARTIELLE', libelle: 'Partiellement reçue', commandees: 15, recues: 9, restantes: 6 });
    expect(
      statutReception({ lignes: [{ qte: 10, qteRecue: 10 }, { qte: 5, qteRecue: 5 }] }),
    ).toMatchObject({ code: 'RECEPTIONNEE', libelle: 'Réceptionnée', restantes: 0 });
  });

  it('produit le titre adapté au type de document', () => {
    expect(titreDocumentAchat(ACHAT_MANUEL)).toBe('Bon de réception ABCDEF12');
    expect(titreDocumentAchat(ACHAT_APPRO)).toBe('Bon de commande fournisseur 12345678');
  });
});

describe('Documents d’achat — génération HTML', () => {
  it('génère un bon de réception pour un achat manuel', () => {
    const html = sansEspacesFins(construireDocumentAchat(ACHAT_MANUEL, ENTREPRISE));
    expect(html).toContain('BON DE RÉCEPTION');
    expect(html).not.toContain('BON DE COMMANDE FOURNISSEUR');
    expect(html).toContain('N° :</strong> ABCDEF12');
    expect(html).toContain('Date :</strong> 20/12/2026');
    expect(html).toContain('15 000 FCFA');
    expect(html).toContain('Mode de paiement');
    expect(html).toContain('ESPECES');
    expect(html).toContain('Livré par (fournisseur)');
    expect(html).toContain('Reçu par (magasinier)');
    expect(html).toContain('Chams &amp; Co');
    expect(html).toContain('RCCM : CI-ABJ-2020');
    // Valeurs utilisateur échappées
    expect(html).toContain('Grossiste &lt;CI&gt;');
    expect(html).toContain('Déodorant &lt;b&gt;X&lt;/b&gt;');
    expect(html).not.toContain('<b>X</b>');
    expect(html).not.toContain('<CI>');
    // Aucun script inline
    expect(html).not.toMatch(/<script[\s>]/i);
    // Logo absolu
    expect(html).toContain('src="https://cdn.example.com/logo.png"');
  });

  it('génère un bon de commande fournisseur avec suivi de réception', () => {
    const html = sansEspacesFins(construireDocumentAchat(ACHAT_APPRO, ENTREPRISE));
    expect(html).toContain('BON DE COMMANDE FOURNISSEUR');
    expect(html).not.toContain('BON DE RÉCEPTION');
    expect(html).toContain('Qté commandée');
    expect(html).toContain('Qté reçue');
    expect(html).toContain('Restant');
    expect(html).toContain('Partiellement reçue');
    expect(html).toContain('Commandé :</strong> 15');
    expect(html).toContain('Reçu :</strong> 9');
    expect(html).toContain('Restant :</strong> 6');
    expect(html).toContain('12 000 FCFA');
    expect(html).toContain('Émis par (magasin / achats)');
    expect(html).toContain('Visa de la direction');
    expect(html).not.toContain('Livré par (fournisseur)');
  });

  it('tolère les champs manquants et retombe sur le logo par défaut', () => {
    const html = sansEspacesFins(
      construireDocumentAchat({ id: 'zzz', lignes: [{ produitNom: 'Test', qte: 2, prixUnit: 500 }] }, {}),
    );
    expect(html).toContain('CHAMS ENTREPRISE GROUPS');
    expect(html).toContain('Fournisseur non renseigné');
    expect(html).toContain('BON DE RÉCEPTION');
    expect(html).toContain('chams-logo1.jpg');
    expect(html).toContain('1 000 FCFA');
    expect(construireDocumentAchat(null)).toBe('');
  });
});
