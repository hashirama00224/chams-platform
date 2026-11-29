/**
 * Moteur de calculs métier — Chams Entreprise Groups
 *
 * Centralise toutes les formules de calcul financier et commercial.
 * Ces fonctions sont pures (pas d'effet de bord) et testables unitairement.
 * Elles sont la source de vérité pour le frontend (prévisualisation)
 * et sont dupliquées/validées côté backend.
 *
 * Règle : toute modification de formule doit être accompagnée d'un test.
 */

// Taux de taxes par défaut (Côte d'Ivoire)
export const TVA_RATE = 0.18;
export const AIRSI_RATE = 0.05;

/**
 * Calcule le détail complet d'un produit à partir de ses champs de saisie.
 *
 * @param {Object} input
 * @param {number} input.achatHT - Prix d'achat HT
 * @param {boolean} input.tvaAchatOn - TVA 18% sur achat
 * @param {boolean} input.tvaVenteOn - TVA 18% sur vente
 * @param {boolean} input.airsiOn - AIRSI 5% sur facture d'achat
 * @param {number} input.venteHT - Prix de vente public HT
 * @param {number} input.grosHT - Prix grossiste HT
 * @returns {Object} Détail complet
 */
export function calcDetailProduit(input) {
  const {
    achatHT = 0,
    tvaAchatOn = false,
    tvaVenteOn = false,
    airsiOn = false,
    venteHT = 0,
    grosHT = 0,
  } = input;

  const tvaAchat = tvaAchatOn ? Math.round(achatHT * TVA_RATE) : 0;
  const airsi = airsiOn ? Math.round(achatHT * AIRSI_RATE) : 0;
  const achatTTC = achatHT + tvaAchat; // montant de la facture fournisseur
  const cout = achatHT + tvaAchat + airsi; // coût de revient réel

  const tvaVente = tvaVenteOn ? Math.round(venteHT * TVA_RATE) : 0;
  const tvaGros = tvaVenteOn ? Math.round(grosHT * TVA_RATE) : 0;
  const venteFinal = venteHT + tvaVente; // prix payé par le client
  const grosFinal = grosHT + tvaGros;

  const marge = venteHT > 0 ? ((venteHT - cout) / venteHT) * 100 : 0;
  const margeAbsolue = venteHT - cout;

  return {
    achatHT,
    tvaAchatOn,
    tvaVenteOn,
    airsiOn,
    tvaAchat,
    airsi,
    achatTTC,
    cout,
    venteHT,
    grosHT,
    tvaVente,
    tvaGros,
    venteFinal,
    grosFinal,
    marge: Math.round(marge * 10) / 10,
    margeAbsolue,
  };
}

/**
 * Calcule la marge brute d'une ligne de commande.
 *
 * @param {number} prixVente - Prix de vente unitaire
 * @param {number} prixAchat - Coût de revient unitaire
 * @param {number} qte - Quantité
 * @returns {Object} { margeUnitaire, margeTotale, tauxMarge }
 */
export function calcMargeLigne(prixVente, prixAchat, qte = 1) {
  const margeUnitaire = prixVente - prixAchat;
  const margeTotale = margeUnitaire * qte;
  const ca = prixVente * qte;
  const tauxMarge = ca > 0 ? (margeTotale / ca) * 100 : 0;
  const tauxMarque = prixAchat > 0 ? (margeTotale / (prixAchat * qte)) * 100 : 0;

  return {
    margeUnitaire: Math.round(margeUnitaire),
    margeTotale: Math.round(margeTotale),
    ca: Math.round(ca),
    tauxMarge: Math.round(tauxMarge * 10) / 10,
    tauxMarque: Math.round(tauxMarque * 10) / 10,
  };
}

/**
 * Calcule le total d'une commande à partir de ses lignes.
 *
 * @param {Array} lignes - [{qte, prixUnit}]
 * @param {number} remise - Remise en FCFA
 * @returns {Object} { subtotal, total, remise }
 */
export function calcTotalCommande(lignes, remise = 0) {
  const subtotal = lignes.reduce((s, l) => s + (l.qte || 0) * (l.prixUnit || 0), 0);
  const total = Math.max(0, subtotal - (remise || 0));
  return {
    subtotal: Math.round(subtotal),
    remise: Math.round(remise || 0),
    total: Math.round(total),
  };
}

/**
 * Calcule le solde d'un client.
 *
 * @param {Array} commandes - Commandes du client (non annulées)
 * @param {Array} paiements - Paiements reçus
 * @param {Array} avoirs - Avoirs (remboursements)
 * @returns {Object} { totalAchats, totalPaiements, totalAvoirs, solde, encours }
 */
export function calcSoldeClient(commandes, paiements = [], avoirs = []) {
  const commandesValides = commandes.filter((c) => c.statut !== 'ANNULEE');
  const totalAchats = commandesValides.reduce((s, c) => s + (c.total || 0), 0);
  // Paiements = paiements séparés + montantPaye dénormalisé sur les commandes
  const totalPaiements =
    paiements.reduce((s, p) => s + (p.montant || 0), 0) +
    commandesValides.reduce((s, c) => s + (c.montantPaye || 0), 0);
  const totalAvoirs = avoirs.reduce((s, a) => s + (a.montant || 0), 0);
  const solde = totalAchats - totalPaiements - totalAvoirs;
  const encours = commandesValides
    .filter((c) => c.paiementStatut !== 'PAYE_COMPTANT')
    .reduce((s, c) => s + ((c.total || 0) - (c.montantPaye || 0)), 0);

  return {
    totalAchats: Math.round(totalAchats),
    totalPaiements: Math.round(totalPaiements),
    totalAvoirs: Math.round(totalAvoirs),
    solde: Math.round(solde),
    encours: Math.round(encours),
  };
}

/**
 * Calcule les créances (montants dus) d'un ensemble de commandes.
 *
 * @param {Array} commandes - Toutes les commandes
 * @returns {Array} Liste des créances avec { commande, reste, retard }
 */
export function calcCreances(commandes, dateReference = new Date()) {
  const ref = dateReference instanceof Date ? dateReference : new Date(dateReference);
  ref.setHours(0, 0, 0, 0);

  return commandes
    .filter((c) => c.statut !== 'ANNULEE' && (c.paiementStatut === 'NON_PAYE' || c.paiementStatut === 'PARTIELLEMENT_PAYE'))
    .map((c) => {
      const reste = (c.total || 0) - (c.montantPaye || 0);
      const echeance = c.echeance ? new Date(c.echeance) : null;
      const retard = echeance ? echeance < ref : false;
      return { commande: c, reste: Math.round(reste), retard };
    });
}

/**
 * Calcule le stock disponible (physique - réservé).
 *
 * @param {number} stockPhysique
 * @param {number} stockReserve
 * @returns {number}
 */
export function calcStockDisponible(stockPhysique, stockReserve = 0) {
  return Math.max(0, (stockPhysique || 0) - (stockReserve || 0));
}

/**
 * Détermine si un produit est en alerte de stock.
 *
 * @param {number} stockDisponible
 * @param {number} seuilAlerte
 * @returns {string} 'rupture' | 'faible' | 'ok'
 */
export function statutStock(stockDisponible, seuilAlerte) {
  if (stockDisponible <= 0) return 'rupture';
  if (stockDisponible <= seuilAlerte) return 'faible';
  return 'ok';
}

/**
 * Calcule les KPIs financiers d'un ensemble de commandes livrées.
 *
 * @param {Array} commandesLivrees - Commandes avec statut LIVREE
 * @param {Array} livraisons - Livraisons (pour commissions)
 * @returns {Object} { ca, coutAchat, commissions, benefice, marge, tauxMarge }
 */
export function calcKPIsFinanciers(commandesLivrees, livraisons = []) {
  const ca = commandesLivrees.reduce((s, c) => s + (c.total || 0), 0);
  const coutAchat = commandesLivrees.reduce(
    (s, c) => s + (c.lignes || []).reduce((ls, l) => ls + (l.prixAchat || 0) * (l.qte || 0), 0),
    0
  );
  const commissions = livraisons.reduce((s, l) => s + (l.commission || 0) + (l.carburant || 0), 0);
  const benefice = ca - coutAchat - commissions;
  const marge = benefice;
  const tauxMarge = ca > 0 ? (benefice / ca) * 100 : 0;

  return {
    ca: Math.round(ca),
    coutAchat: Math.round(coutAchat),
    commissions: Math.round(commissions),
    benefice: Math.round(benefice),
    marge: Math.round(marge),
    tauxMarge: Math.round(tauxMarge * 10) / 10,
  };
}

/**
 * Calcule la prévision de stock pour un produit.
 *
 * @param {number} stockActuel
 * @param {number} qteVendue30j - Quantité vendue sur 30 jours
 * @returns {Object} { ventesParJour, joursRestants, dateRupture, qteRecommandee }
 */
export function calcPrevisionStock(stockActuel, qteVendue30j, dateReference = new Date()) {
  const ref = dateReference instanceof Date ? dateReference : new Date(dateReference);
  const ventesParJour = (qteVendue30j || 0) / 30;

  let joursRestants = null;
  let dateRupture = null;

  if (ventesParJour > 0) {
    joursRestants = stockActuel > 0 ? Math.floor(stockActuel / ventesParJour) : 0;
    const dr = new Date(ref);
    dr.setDate(dr.getDate() + joursRestants);
    dateRupture = dr.toISOString().split('T')[0];
  }

  const qteRecommandee =
    ventesParJour > 0 ? Math.max(0, Math.ceil(ventesParJour * 45) - stockActuel) : 0;

  return {
    ventesParJour: Math.round(ventesParJour * 100) / 100,
    joursRestants,
    dateRupture,
    qteRecommandee,
  };
}

/**
 * Calcule le score RFM d'un client.
 *
 * @param {Object} client - { caTotal, nbCmds, lastPurchase }
 * @param {number} maxCA - CA max parmi tous les clients
 * @returns {Object} { score, statut, badge }
 */
export function calcScoreClient(client, maxCA = 1) {
  const cmds = client.nbCmds || 0;
  const caTotal = client.caTotal || 0;
  const lastPurchase = client.lastPurchase;

  if (cmds === 0 || !lastPurchase) {
    return { score: 0, statut: 'Nouveau', badge: 'badge-bleu', emoji: '🆕', joursInactif: null };
  }

  const joursInactif = Math.floor((new Date() - new Date(lastPurchase)) / (1000 * 60 * 60 * 24));
  const scoreCA = Math.min(40, Math.round((caTotal / Math.max(maxCA, 1)) * 40));
  const scoreFreq = Math.min(30, Math.round(Math.min(cmds / 10, 1) * 30));
  const scoreRecence = joursInactif <= 15 ? 30 : joursInactif <= 30 ? 20 : joursInactif <= 60 ? 10 : 0;
  const score = scoreCA + scoreFreq + scoreRecence;

  let statut, badge, emoji;
  if (score >= 75) {
    statut = 'VIP';
    badge = 'badge-or';
    emoji = '🏆';
  } else if (score >= 50) {
    statut = 'Actif';
    badge = 'badge-vert';
    emoji = '✅';
  } else if (score >= 25) {
    statut = 'Tiède';
    badge = 'badge-or';
    emoji = '⚠️';
  } else {
    statut = 'Endormi';
    badge = 'badge-rouge';
    emoji = '😴';
  }

  return { score, statut, badge, emoji, joursInactif };
}

/**
 * Calcule la quantité recommandée pour une commande fournisseur.
 *
 * @param {number} stockActuel
 * @param {number} seuilAlerte
 * @returns {number}
 */
export function calcQteCommandeFournisseur(stockActuel, seuilAlerte) {
  return Math.max((seuilAlerte || 0) * 3 - (stockActuel || 0), 1);
}

/**
 * Sanitize une chaîne pour éviter les injections XSS.
 * À utiliser avant tout innerHTML avec des données utilisateur.
 *
 * @param {string} str
 * @returns {string}
 */
export function sanitize(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default {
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
};
