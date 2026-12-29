import { describe, it, expect } from 'vitest';
import {
  STATUTS_INVENTAIRE,
  libelleStatutInventaire,
  classeStatutInventaire,
  estInventaireModifiable,
  estLigneComptee,
  calculerEcart,
  formaterEcart,
  valoriserEcart,
  formaterMontantSigne,
  calculerResumeInventaire,
  libellePortee,
  titreFicheComptage,
  titrePvInventaire,
  construireFicheComptage,
  construirePvInventaire,
} from '../src/utils/inventaires.js';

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

const LIGNES = [
  {
    id: 'l1',
    produitId: 'p1',
    produitNom: 'Déodorant <b>X</b>',
    produitRef: 'REF-1',
    codeBarres: '123456',
    categorie: 'Hygiène',
    unite: 'boîte',
    prixAchat: 1000,
    stockTheorique: 10,
    stockCompte: 7,
    ecart: -3,
  },
  {
    id: 'l2',
    produitId: 'p2',
    produitNom: 'Savon',
    produitRef: null,
    codeBarres: null,
    categorie: 'Hygiène',
    unite: null,
    prixAchat: 500,
    stockTheorique: 4,
    stockCompte: 6,
    ecart: 2,
  },
  {
    id: 'l3',
    produitId: 'p3',
    produitNom: 'Gel',
    produitRef: 'GEL',
    codeBarres: null,
    categorie: 'Hygiène',
    unite: 'flacon',
    prixAchat: 2000,
    stockTheorique: 8,
    stockCompte: 8,
    ecart: 0,
  },
  {
    id: 'l4',
    produitId: 'p4',
    produitNom: 'Masque',
    produitRef: null,
    codeBarres: null,
    categorie: 'Hygiène',
    unite: null,
    prixAchat: 250,
    stockTheorique: 50,
    stockCompte: null,
    ecart: null,
  },
];

const INVENTAIRE_VALIDE = {
  id: 'inv-1',
  num: 'INV-0007',
  libelle: 'Inventaire <fin> de mois',
  categorie: 'Hygiène',
  statut: 'VALIDE',
  notes: 'Comptage du soir & vérification',
  createdAt: '2026-12-20T10:00:00.000Z',
  valideAt: '2026-12-20T18:30:00.000Z',
  utilisateur: { prenom: 'Awa', nom: 'Koné', email: 'awa@chams.ci' },
  validePar: { prenom: 'Moussa', nom: 'Diallo', email: 'moussa@chams.ci' },
  lignes: LIGNES,
};

const INVENTAIRE_EN_COURS = {
  ...INVENTAIRE_VALIDE,
  id: 'inv-2',
  num: 'INV-0008',
  libelle: null,
  categorie: null,
  statut: 'EN_COURS',
  notes: null,
  valideAt: null,
  validePar: null,
};

describe('Inventaire - libellés, statuts et calculs', () => {
  it('expose les libellés, classes et la règle de modification', () => {
    expect(Object.keys(STATUTS_INVENTAIRE)).toEqual(['EN_COURS', 'VALIDE', 'ANNULE']);
    expect(libelleStatutInventaire('EN_COURS')).toBe('En cours');
    expect(libelleStatutInventaire('VALIDE')).toBe('Validé');
    expect(libelleStatutInventaire('ANNULE')).toBe('Annulé');
    expect(libelleStatutInventaire('AUTRE')).toBe('AUTRE');
    expect(libelleStatutInventaire(null)).toBe('—');
    expect(classeStatutInventaire('EN_COURS')).toBe('badge-or');
    expect(classeStatutInventaire('VALIDE')).toBe('badge-vert');
    expect(classeStatutInventaire('ANNULE')).toBe('badge-gris');
    expect(classeStatutInventaire('inconnu')).toBe('badge-gris');
    expect(estInventaireModifiable({ statut: 'EN_COURS' })).toBe(true);
    expect(estInventaireModifiable({ statut: 'valide' })).toBe(false);
    expect(estInventaireModifiable({})).toBe(false);
  });

  it('détecte une ligne comptée (0 inclus) et calcule les écarts', () => {
    expect(estLigneComptee({ stockCompte: 0 })).toBe(true);
    expect(estLigneComptee({ stockCompte: 5 })).toBe(true);
    expect(estLigneComptee({ stockCompte: null })).toBe(false);
    expect(estLigneComptee({})).toBe(false);
    expect(estLigneComptee({ stockCompte: '' })).toBe(false);

    expect(calculerEcart(7, 10)).toBe(-3);
    expect(calculerEcart(6, 4)).toBe(2);
    expect(calculerEcart(0, 5)).toBe(-5);
    expect(calculerEcart(8, 8)).toBe(0);
    expect(calculerEcart(null, 10)).toBeNull();
    expect(calculerEcart(undefined, 10)).toBeNull();
    expect(calculerEcart('', 10)).toBeNull();
    expect(calculerEcart('abc', 10)).toBeNull();

    expect(formaterEcart(2)).toBe('+2');
    expect(formaterEcart(-3)).toBe('-3');
    expect(formaterEcart(0)).toBe('0');
    expect(formaterEcart(null)).toBe('—');
    expect(formaterEcart(undefined)).toBe('—');
    expect(formaterEcart('x')).toBe('—');
  });

  it('valorise les écarts et formate les montants signés', () => {
    expect(valoriserEcart(LIGNES[0])).toBe(-3000);
    expect(valoriserEcart(LIGNES[1])).toBe(1000);
    expect(valoriserEcart(LIGNES[2])).toBe(0);
    expect(valoriserEcart(LIGNES[3])).toBe(0);
    // Recalcul à partir de stockCompte/stockTheorique si `ecart` est absent
    expect(valoriserEcart({ stockCompte: 5, stockTheorique: 8, prixAchat: 200 })).toBe(-600);
    expect(valoriserEcart(null)).toBe(0);

    const sansEspaces = (v) => String(v).replace(/[\u00A0\u202F]/g, ' ');
    expect(sansEspaces(formaterMontantSigne(2000))).toBe('+2 000 FCFA');
    expect(sansEspaces(formaterMontantSigne(-3000))).toBe('-3 000 FCFA');
    expect(sansEspaces(formaterMontantSigne(0))).toBe('0 FCFA');
    expect(sansEspaces(formaterMontantSigne(1500, false))).toBe('+1 500');
  });

  it('calcule la synthèse d’un inventaire comme l’API', () => {
    const resume = calculerResumeInventaire(LIGNES);
    expect(resume).toEqual({
      nbLignes: 4,
      nbComptes: 3,
      nbNonComptes: 1,
      nbEcarts: 2,
      nbSurplus: 1,
      nbManquants: 1,
      unitesSurplus: 2,
      unitesManquant: 3,
      valorisationSurplus: 1000,
      valorisationManquant: 3000,
      valorisationNette: -2000,
    });
    expect(calculerResumeInventaire([])).toMatchObject({
      nbLignes: 0,
      nbComptes: 0,
      nbNonComptes: 0,
      nbEcarts: 0,
      valorisationNette: 0,
    });
    expect(calculerResumeInventaire(null)).toMatchObject({ nbLignes: 0 });
    // Ligne sans écart pré-calculé (null) mais avec quantité comptée : recalcul
    expect(
      calculerResumeInventaire([{ stockTheorique: 10, stockCompte: 12, ecart: null, prixAchat: 100 }]),
    ).toMatchObject({ nbComptes: 1, nbEcarts: 1, nbSurplus: 1, valorisationSurplus: 200 });
  });

  it('décrit la portée de l’inventaire', () => {
    expect(libellePortee({ categorie: 'Hygiène' })).toBe('Catégorie : Hygiène');
    expect(libellePortee({ categorie: null })).toBe('Tous les produits');
    expect(libellePortee(null)).toBe('Tous les produits');
  });
});

describe('Inventaire - fiche de comptage', () => {
  it('produit le titre et un HTML imprimable sans révéler le stock théorique', () => {
    expect(titreFicheComptage(INVENTAIRE_VALIDE)).toBe('Fiche de comptage INV-0007');
    expect(titreFicheComptage(null)).toBe('Fiche de comptage');
    expect(construireFicheComptage(null)).toBe('');

    const html = sansEspacesFins(construireFicheComptage(INVENTAIRE_VALIDE, ENTREPRISE));
    expect(html).toContain('FICHE DE COMPTAGE');
    expect(html).toContain('N° :</strong> INV-0007');
    expect(html).toContain('Ouvert le :</strong> 20/12/2026');
    expect(html).toContain('Statut :</strong>');
    expect(html).toContain('Validé');
    expect(html).toContain('Chams &amp; Co');
    expect(html).toContain('RCCM : CI-ABJ-2020');
    expect(html).toContain('Catégorie : Hygiène');
    expect(html).toContain('Produits à compter :</strong> 4');
    expect(html).toContain('Awa Koné');
    expect(html).toContain('Quantité comptée');
    expect(html).toContain('Observation');
    expect(html).toContain('Compté par (magasinier)');
    expect(html).toContain('Vérifié par (responsable)');
    // Valeurs utilisateur échappées
    expect(html).toContain('Déodorant &lt;b&gt;X&lt;/b&gt;');
    expect(html).toContain('Inventaire &lt;fin&gt; de mois');
    expect(html).toContain('Comptage du soir &amp; vérification');
    expect(html).not.toContain('<b>X</b>');
    expect(html).not.toContain('<fin>');
    // Le stock théorique et les quantités comptées ne figurent pas sur la fiche
    expect(html).not.toContain('Stock théorique');
    expect(html).not.toContain('>10<');
    expect(html).not.toContain('>50<');
    // Aucun script inline, logo absolu
    expect(html).not.toMatch(/<script[\s>]/i);
    expect(html).toContain('src="https://cdn.example.com/logo.png"');
  });

  it('supporte un inventaire sans catégorie, sans notes et sans lignes', () => {
    const html = construireFicheComptage(
      { ...INVENTAIRE_EN_COURS, lignes: [] },
      ENTREPRISE,
    );
    expect(html).toContain('Tous les produits');
    expect(html).toContain('En cours');
    expect(html).toContain('Aucun produit à compter');
    expect(html).not.toContain('Consignes / notes');
    expect(html).not.toContain('Prix achat');
  });
});

describe('Inventaire - procès-verbal', () => {
  it('produit un PV complet pour un inventaire validé', () => {
    expect(titrePvInventaire(INVENTAIRE_VALIDE)).toBe("PV d'inventaire INV-0007");
    expect(titrePvInventaire({})).toBe("PV d'inventaire");
    expect(construirePvInventaire(null)).toBe('');

    const html = sansEspacesFins(construirePvInventaire(INVENTAIRE_VALIDE, ENTREPRISE));
    expect(html).toContain("PROCÈS-VERBAL D'INVENTAIRE");
    expect(html).toContain('N° :</strong> INV-0007');
    expect(html).toContain('Catégorie : Hygiène');
    expect(html).toContain('Lignes :</strong> 4');
    expect(html).toContain('Comptées :</strong> 3');
    expect(html).toContain('Non comptées :</strong> 1');
    expect(html).toContain('Écarts :</strong> 2 (1 en plus, 1 en moins)');
    expect(html).toContain('Validé le :</strong> 20/12/2026');
    expect(html).toContain('Moussa Diallo');
    expect(html).toContain('Stock théorique');
    expect(html).toContain('Qté comptée');
    expect(html).toContain('Valorisation écart');
    // Lignes : écart négatif, positif, nul et non comptée
    expect(html).toContain('Déodorant &lt;b&gt;X&lt;/b&gt;');
    expect(html).toContain('-3');
    expect(html).toContain('-3 000 FCFA');
    expect(html).toContain('+2');
    expect(html).toContain('+1 000 FCFA');
    expect(html).toContain('Masque');
    // Valorisation nette : -2000
    expect(html).toContain('-2 000 FCFA');
    expect(html).toContain('Valorisation nette des écarts');
    // Mentions de statut et signatures
    expect(html).toContain('ajustés en stock');
    expect(html).toContain('Le responsable du magasin');
    expect(html).toContain('La direction (validation)');
    // Échappement et sécurité
    expect(html).toContain('Inventaire &lt;fin&gt; de mois');
    expect(html).toContain('Comptage du soir &amp; vérification');
    expect(html).not.toContain('<b>X</b>');
    expect(html).not.toContain('<fin>');
    expect(html).not.toMatch(/<script[\s>]/i);
    expect(html).toContain('src="https://cdn.example.com/logo.png"');
  });

  it('adapte les mentions pour un inventaire en cours ou annulé', () => {
    const enCours = construirePvInventaire(INVENTAIRE_EN_COURS, ENTREPRISE);
    expect(enCours).toContain('Tous les produits');
    expect(enCours).toContain('En cours');
    expect(enCours).toContain('Document provisoire');
    expect(enCours).toContain('En attente de validation');
    expect(enCours).toContain('Non comptées :</strong> 1');
    expect(enCours).not.toContain('Validé le');
    expect(enCours).not.toContain('Comptage du soir');

    const annule = construirePvInventaire(
      { ...INVENTAIRE_EN_COURS, statut: 'ANNULE' },
      ENTREPRISE,
    );
    expect(annule).toContain('Annulé');
    expect(annule).toContain('Inventaire annulé');
    expect(annule).toContain('aucun ajustement de stock n&#39;a été appliqué');

    const vide = construirePvInventaire(
      { ...INVENTAIRE_EN_COURS, lignes: [] },
      {},
    );
    expect(vide).toContain('Aucune ligne d’inventaire'.replace('’', "'"));
    expect(vide).toContain('CHAMS ENTREPRISE GROUPS');
  });
});
