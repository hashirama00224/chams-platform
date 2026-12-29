import { describe, it, expect } from 'vitest';
import {
  SEUIL_PEREMPTION_JOURS,
  HORIZONS_PEREMPTION,
  STATUTS_PEREMPTION,
  joursAvantPeremption,
  statutPeremption,
  libelleStatutPeremption,
  libelleCourtStatutPeremption,
  classeStatutPeremption,
  libelleEcheance,
  formaterDatePeremption,
  datePourInput,
  valeurStockProduit,
  titreEtatPeremption,
  construireEtatPeremption,
} from '../src/utils/peremption.js';

// Intl insère des espaces insécables (étroites ou non) dans les montants.
const sansEspacesFins = (html) => String(html).replace(/[\u00A0\u202F]/g, ' ');
const REFERENCE = new Date('2026-12-29T10:00:00.000Z');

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

const PRODUITS = [
  {
    id: 'p1',
    nom: 'Lait <b>corps</b>',
    categorie: 'Lait corps',
    numeroLot: 'LOT-PERIME',
    datePeremption: '2026-12-19T00:00:00.000Z',
    joursAvantPeremption: -10,
    statutPeremption: 'PERIME',
    stock: 8,
    unite: 'flacon',
    prixAchat: 500,
    valeurStock: 4000,
  },
  {
    id: 'p2',
    nom: 'Shampooing doux',
    categorie: 'Shampooing',
    numeroLot: 'LOT-PROCHE',
    datePeremption: '2027-01-08T00:00:00.000Z',
    joursAvantPeremption: 10,
    statutPeremption: 'PROCHE',
    stock: 5,
    unite: null,
    prixAchat: 1000,
    valeurStock: 5000,
  },
  {
    id: 'p3',
    nom: 'Savon',
    categorie: 'Savon',
    numeroLot: null,
    datePeremption: null,
    joursAvantPeremption: null,
    statutPeremption: 'SANS_DATE',
    stock: 12,
    unite: 'pièce',
    prixAchat: 250,
    valeurStock: 3000,
  },
];

const STATS = {
  perimes: 1,
  proches: 1,
  ok: 0,
  sansDate: 1,
  valeurPerimee: 4000,
  valeurProche: 5000,
};

describe('Péremption - statuts et échéances', () => {
  it('expose les constantes et les libellés', () => {
    expect(SEUIL_PEREMPTION_JOURS).toBe(30);
    expect(HORIZONS_PEREMPTION).toEqual([30, 60, 90]);
    expect(Object.keys(STATUTS_PEREMPTION)).toEqual(['PERIME', 'PROCHE', 'OK', 'SANS_DATE']);
    expect(libelleStatutPeremption('PERIME')).toBe('Périmé');
    expect(libelleStatutPeremption('proche')).toBe('Bientôt périmé');
    expect(libelleStatutPeremption('OK')).toBe('Conforme');
    expect(libelleStatutPeremption('SANS_DATE')).toBe('Sans date');
    expect(libelleStatutPeremption('AUTRE')).toBe('Sans date');
    expect(libelleStatutPeremption(null)).toBe('Sans date');
    expect(libelleCourtStatutPeremption('PERIME')).toBe('Périmé');
    expect(libelleCourtStatutPeremption('PROCHE')).toBe('Bientôt');
    expect(classeStatutPeremption('PERIME')).toBe('badge-rouge');
    expect(classeStatutPeremption('PROCHE')).toBe('badge-or');
    expect(classeStatutPeremption('OK')).toBe('badge-vert');
    expect(classeStatutPeremption('SANS_DATE')).toBe('badge-gris');
    expect(classeStatutPeremption('inconnu')).toBe('badge-gris');
  });

  it('calcule les jours calendaires avant péremption', () => {
    expect(joursAvantPeremption('2026-12-29', REFERENCE)).toBe(0);
    expect(joursAvantPeremption('2026-12-29T23:59:59.000Z', REFERENCE)).toBe(0);
    expect(joursAvantPeremption('2026-12-31', REFERENCE)).toBe(2);
    expect(joursAvantPeremption('2027-01-28', REFERENCE)).toBe(30);
    expect(joursAvantPeremption('2026-12-19', REFERENCE)).toBe(-10);
    expect(joursAvantPeremption(new Date('2027-01-08T00:00:00.000Z'), REFERENCE)).toBe(10);
    expect(joursAvantPeremption(null, REFERENCE)).toBeNull();
    expect(joursAvantPeremption(undefined, REFERENCE)).toBeNull();
    expect(joursAvantPeremption('', REFERENCE)).toBeNull();
    expect(joursAvantPeremption('pas-une-date', REFERENCE)).toBeNull();
  });

  it('détermine le statut selon l’horizon', () => {
    expect(statutPeremption('2026-12-19', 30, REFERENCE)).toBe('PERIME');
    expect(statutPeremption('2026-12-28', 30, REFERENCE)).toBe('PERIME');
    expect(statutPeremption('2026-12-29', 30, REFERENCE)).toBe('PROCHE');
    expect(statutPeremption('2026-12-30', 30, REFERENCE)).toBe('PROCHE');
    expect(statutPeremption('2027-01-28', 30, REFERENCE)).toBe('PROCHE');
    expect(statutPeremption('2027-01-29', 30, REFERENCE)).toBe('OK');
    // Horizon personnalisé
    expect(statutPeremption('2027-01-28', 15, REFERENCE)).toBe('OK');
    expect(statutPeremption('2027-01-13', 15, REFERENCE)).toBe('PROCHE');
    // Valeur par défaut : 30 jours
    expect(statutPeremption('2027-01-28', undefined, REFERENCE)).toBe('PROCHE');
    expect(statutPeremption(null, 30, REFERENCE)).toBe('SANS_DATE');
    expect(statutPeremption('', 30, REFERENCE)).toBe('SANS_DATE');
    expect(statutPeremption('n’importe quoi', 30, REFERENCE)).toBe('SANS_DATE');
  });

  it('formate l’échéance en texte lisible', () => {
    expect(libelleEcheance(0)).toBe("Expire aujourd'hui");
    expect(libelleEcheance(1)).toBe('Expire demain');
    expect(libelleEcheance(10)).toBe('Expire dans 10 jours');
    expect(libelleEcheance(30)).toBe('Expire dans 30 jours');
    expect(libelleEcheance(-1)).toBe('Périmé depuis hier');
    expect(libelleEcheance(-10)).toBe('Périmé depuis 10 jours');
    expect(libelleEcheance(null)).toBe('—');
    expect(libelleEcheance(undefined)).toBe('—');
    expect(libelleEcheance('')).toBe('—');
    expect(libelleEcheance('abc')).toBe('—');
  });

  it('formate les dates sans décalage de fuseau et prépare les champs date', () => {
    expect(formaterDatePeremption('2026-12-05T00:00:00.000Z')).toBe('05/12/2026');
    expect(formaterDatePeremption('2027-01-08')).toBe('08/01/2027');
    expect(formaterDatePeremption(null)).toBe('—');
    expect(formaterDatePeremption('')).toBe('—');
    expect(formaterDatePeremption('invalide')).toBe('—');

    expect(datePourInput('2026-12-05T00:00:00.000Z')).toBe('2026-12-05');
    expect(datePourInput('2027-01-08')).toBe('2027-01-08');
    expect(datePourInput(null)).toBe('');
    expect(datePourInput('invalide')).toBe('');
  });

  it('valorise le stock d’un produit', () => {
    expect(valeurStockProduit({ stock: 8, prixAchat: 500 })).toBe(4000);
    expect(valeurStockProduit({ stock: 3, prixAchat: 0.1 })).toBe(0.3);
    expect(valeurStockProduit({ stock: '5', prixAchat: '200' })).toBe(1000);
    expect(valeurStockProduit({})).toBe(0);
    expect(valeurStockProduit(null)).toBe(0);
    expect(valeurStockProduit({ stock: 4, prixAchat: 'x' })).toBe(0);
  });
});

describe('Péremption - état imprimable', () => {
  it('construit le titre et un HTML complet échappé', () => {
    expect(titreEtatPeremption()).toBe('État des péremptions (≤ 30 j)');
    expect(titreEtatPeremption(60)).toBe('État des péremptions (≤ 60 j)');

    const html = sansEspacesFins(
      construireEtatPeremption({
        produits: PRODUITS,
        stats: STATS,
        entreprise: ENTREPRISE,
        seuilJours: 30,
        options: { reference: REFERENCE },
      }),
    );
    expect(html).toContain('ÉTAT DES PÉREMPTIONS');
    expect(html).toContain('Chams &amp; Co');
    expect(html).toContain('RCCM : CI-ABJ-2020');
    expect(html).toContain('CC : 1234567 A');
    expect(html).toContain('Édité le :</strong> 29/12/2026');
    expect(html).toContain('Horizon :</strong> ≤ 30 jours');
    expect(html).toContain('Produits listés :</strong> 3');
    // Cartes de synthèse
    expect(html).toContain('>Périmés<');
    expect(html).toContain('>Bientôt périmés (≤ 30 j)<');
    expect(html).toContain('>Conformes<');
    expect(html).toContain('>Sans date<');
    expect(html).toContain('4 000 FCFA');
    expect(html).toContain('5 000 FCFA');
    // Lignes
    expect(html).toContain('Lait &lt;b&gt;corps&lt;/b&gt;');
    expect(html).not.toContain('<b>corps</b>');
    expect(html).toContain('LOT-PERIME');
    expect(html).toContain('LOT-PROCHE');
    expect(html).toContain('19/12/2026');
    expect(html).toContain('08/01/2027');
    expect(html).toContain('Périmé depuis 10 jours');
    expect(html).toContain('Expire dans 10 jours');
    expect(html).toContain('Périmé</span>');
    expect(html).toContain('Bientôt périmé</span>');
    expect(html).toContain('Sans date</span>');
    expect(html).toContain('12');
    expect(html).toContain('pièce');
    // Signatures et mention
    expect(html).toContain('Le responsable du magasin');
    expect(html).toContain('La direction');
    expect(html).not.toMatch(/<script[\s>]/i);
    expect(html).toContain('src="https://cdn.example.com/logo.png"');
  });

  it('affiche le filtre appliqué et un état vide explicite', () => {
    const filtre = construireEtatPeremption({
      produits: [],
      stats: {},
      filtres: { statut: 'PERIME', search: 'lait' },
      entreprise: ENTREPRISE,
      options: { reference: REFERENCE },
    });
    expect(filtre).toContain('Filtre appliqué :');
    expect(filtre).toContain('statut « Périmé »');
    expect(filtre).toContain('recherche « lait »');
    expect(filtre).toContain('Aucun produit ne correspond à ce filtre');
    expect(filtre).toContain('Produits listés :</strong> 0');
  });

  it('recalcule le statut et les jours si absents et gère les valeurs par défaut', () => {
    const html = sansEspacesFins(
      construireEtatPeremption({
        produits: [
          { nom: 'Produit sans statut', datePeremption: '2026-12-19', stock: 2, prixAchat: 100 },
          { nom: 'Produit sans date', stock: 1, prixAchat: 100 },
          { nom: 'Statut inconnu', datePeremption: '2027-03-01', statutPeremption: 'INCONNU', stock: 4, prixAchat: 100 },
        ],
        stats: { perimes: 1, proches: 0, ok: 1, sansDate: 1 },
        entreprise: {},
        seuilJours: 30,
        options: { reference: REFERENCE },
      }),
    );
    expect(html).toContain('CHAMS ENTREPRISE GROUPS');
    expect(html).toContain('Périmé depuis 10 jours');
    expect(html).toContain('Périmé</span>');
    expect(html).toContain('Produit sans date');
    expect(html).toContain('Conforme</span>');
    // Le statut inconnu est recalculé : mars 2027 est au-delà de l'horizon de 30 jours.
    expect(html).toContain('01/03/2027');
    expect(html).not.toContain('INCONNU');
  });
});
