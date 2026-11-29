import { describe, it, expect } from 'vitest';
import {
  TVA_RATE,
  AIRSI_RATE,
  calcDetailProduit,
  calcMargeLigne,
  calcTotalCommande,
  calcSoldeClient,
  calcCreances,
  calcStockDisponible,
  statutStock,
  calcKPIsFinanciers,
  calcPrevisionStock,
  calcScoreClient,
  calcQteCommandeFournisseur,
  sanitize,
} from '../src/utils/calculs.js';

describe('Constantes fiscales', () => {
  it('TVA = 18%', () => expect(TVA_RATE).toBe(0.18));
  it('AIRSI = 5%', () => expect(AIRSI_RATE).toBe(0.05));
});

describe('calcDetailProduit', () => {
  it('calcule le coût de revient avec TVA + AIRSI', () => {
    const r = calcDetailProduit({ achatHT: 1000, tvaAchatOn: true, airsiOn: true });
    expect(r.tvaAchat).toBe(180);
    expect(r.airsi).toBe(50);
    expect(r.cout).toBe(1230);
    expect(r.achatTTC).toBe(1180);
  });

  it('sans taxes, coût = prix achat', () => {
    const r = calcDetailProduit({ achatHT: 1000 });
    expect(r.cout).toBe(1000);
    expect(r.tvaAchat).toBe(0);
    expect(r.airsi).toBe(0);
  });

  it('calcule la TVA sur vente', () => {
    const r = calcDetailProduit({ achatHT: 1000, venteHT: 1500, tvaVenteOn: true });
    expect(r.tvaVente).toBe(270);
    expect(r.venteFinal).toBe(1770);
  });

  it('calcule la marge', () => {
    const r = calcDetailProduit({ achatHT: 1000, venteHT: 1300 });
    expect(r.margeAbsolue).toBe(300);
    expect(r.marge).toBeCloseTo(23.1, 1);
  });

  it('gère les valeurs nulles', () => {
    const r = calcDetailProduit({});
    expect(r.cout).toBe(0);
    expect(r.marge).toBe(0);
  });
});

describe('calcMargeLigne', () => {
  it('calcule marge unitaire et totale', () => {
    const r = calcMargeLigne(2600, 1999, 5);
    expect(r.margeUnitaire).toBe(601);
    expect(r.margeTotale).toBe(3005);
    expect(r.ca).toBe(13000);
  });

  it('calcule taux de marge et taux de marque', () => {
    const r = calcMargeLigne(1000, 800, 1);
    expect(r.tauxMarge).toBe(20);
    expect(r.tauxMarque).toBe(25);
  });

  it('gère prix de vente = 0', () => {
    const r = calcMargeLigne(0, 100, 1);
    expect(r.tauxMarge).toBe(0);
  });
});

describe('calcTotalCommande', () => {
  it('calcule le sous-total et total avec remise', () => {
    const lignes = [{ qte: 2, prixUnit: 1000 }, { qte: 3, prixUnit: 500 }];
    const r = calcTotalCommande(lignes, 200);
    expect(r.subtotal).toBe(3500);
    expect(r.total).toBe(3300);
    expect(r.remise).toBe(200);
  });

  it('total ne peut pas être négatif', () => {
    const r = calcTotalCommande([{ qte: 1, prixUnit: 100 }], 500);
    expect(r.total).toBe(0);
  });

  it('gère tableau vide', () => {
    const r = calcTotalCommande([]);
    expect(r.subtotal).toBe(0);
    expect(r.total).toBe(0);
  });
});

describe('calcSoldeClient', () => {
  it('calcule solde et encours', () => {
    const commandes = [
      { total: 10000, statut: 'LIVREE', paiementStatut: 'PAYE_COMPTANT', montantPaye: 10000 },
      { total: 5000, statut: 'LIVREE', paiementStatut: 'NON_PAYE', montantPaye: 0 },
    ];
    const r = calcSoldeClient(commandes);
    expect(r.totalAchats).toBe(15000);
    expect(r.solde).toBe(5000);
    expect(r.encours).toBe(5000);
  });

  it('exclut les commandes annulées', () => {
    const commandes = [
      { total: 10000, statut: 'ANNULEE', paiementStatut: 'NON_PAYE', montantPaye: 0 },
    ];
    const r = calcSoldeClient(commandes);
    expect(r.totalAchats).toBe(0);
  });

  it('intègre les paiements et avoirs', () => {
    const commandes = [{ total: 10000, statut: 'LIVREE', paiementStatut: 'NON_PAYE', montantPaye: 0 }];
    const paiements = [{ montant: 3000 }];
    const avoirs = [{ montant: 500 }];
    const r = calcSoldeClient(commandes, paiements, avoirs);
    expect(r.solde).toBe(6500);
  });
});

describe('calcCreances', () => {
  it('filtre les commandes non payées', () => {
    const commandes = [
      { id: '1', total: 10000, paiementStatut: 'NON_PAYE', montantPaye: 0, statut: 'LIVREE' },
      { id: '2', total: 5000, paiementStatut: 'PAYE_COMPTANT', montantPaye: 5000, statut: 'LIVREE' },
    ];
    const r = calcCreances(commandes);
    expect(r).toHaveLength(1);
    expect(r[0].reste).toBe(10000);
  });

  it('exclut les commandes annulées', () => {
    const commandes = [
      { id: '1', total: 10000, paiementStatut: 'NON_PAYE', montantPaye: 0, statut: 'ANNULEE' },
    ];
    const r = calcCreances(commandes);
    expect(r).toHaveLength(0);
  });
});

describe('calcStockDisponible', () => {
  it('soustrait le stock réservé', () => {
    expect(calcStockDisponible(10, 3)).toBe(7);
  });

  it('ne retourne jamais négatif', () => {
    expect(calcStockDisponible(2, 5)).toBe(0);
  });
});

describe('statutStock', () => {
  it('rupture si 0', () => expect(statutStock(0, 5)).toBe('rupture'));
  it('faible si <= seuil', () => expect(statutStock(3, 5)).toBe('faible'));
  it('ok sinon', () => expect(statutStock(10, 5)).toBe('ok'));
});

describe('calcKPIsFinanciers', () => {
  it('calcule CA, coût, commissions, bénéfice, marge', () => {
    const commandes = [
      { total: 10000, lignes: [{ prixAchat: 6000, qte: 1 }] },
      { total: 5000, lignes: [{ prixAchat: 3000, qte: 1 }] },
    ];
    const livraisons = [{ commission: 500, carburant: 200 }];
    const r = calcKPIsFinanciers(commandes, livraisons);
    expect(r.ca).toBe(15000);
    expect(r.coutAchat).toBe(9000);
    expect(r.commissions).toBe(700);
    expect(r.benefice).toBe(5300);
    expect(r.tauxMarge).toBeCloseTo(35.3, 1);
  });
});

describe('calcPrevisionStock', () => {
  it('calcule ventes/jour et jours restants', () => {
    const r = calcPrevisionStock(30, 30);
    expect(r.ventesParJour).toBe(1);
    expect(r.joursRestants).toBe(30);
  });

  it('quantité recommandée = ventes 45j - stock', () => {
    const r = calcPrevisionStock(10, 30);
    expect(r.qteRecommandee).toBe(35); // 1*45 - 10
  });

  it('sans vente, pas de prévision', () => {
    const r = calcPrevisionStock(10, 0);
    expect(r.ventesParJour).toBe(0);
    expect(r.joursRestants).toBeNull();
    expect(r.qteRecommandee).toBe(0);
  });
});

describe('calcScoreClient', () => {
  it('score 0 pour client sans commande', () => {
    const r = calcScoreClient({ caTotal: 0, nbCmds: 0, lastPurchase: null });
    expect(r.score).toBe(0);
    expect(r.statut).toBe('Nouveau');
  });

  it('score élevé pour client actif', () => {
    const r = calcScoreClient({ caTotal: 100000, nbCmds: 10, lastPurchase: new Date().toISOString().split('T')[0] }, 100000);
    expect(r.score).toBeGreaterThanOrEqual(75);
    expect(r.statut).toBe('VIP');
  });

  it('score bas pour client inactif', () => {
    const old = new Date(); old.setDate(old.getDate() - 90);
    const r = calcScoreClient({ caTotal: 1000, nbCmds: 1, lastPurchase: old.toISOString().split('T')[0] }, 100000);
    expect(r.statut).toBe('Endormi');
  });
});

describe('calcQteCommandeFournisseur', () => {
  it('calcule qte = seuil*3 - stock', () => {
    expect(calcQteCommandeFournisseur(2, 5)).toBe(13); // 5*3 - 2
  });

  it('minimum 1', () => {
    expect(calcQteCommandeFournisseur(20, 5)).toBe(1);
  });
});

describe('sanitize (XSS)', () => {
  it('échappe les balises HTML', () => {
    expect(sanitize('<script>alert("xss")</script>')).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  it('gère null/undefined', () => {
    expect(sanitize(null)).toBe('');
    expect(sanitize(undefined)).toBe('');
  });

  it('convertit en string', () => {
    expect(sanitize(123)).toBe('123');
  });
});
