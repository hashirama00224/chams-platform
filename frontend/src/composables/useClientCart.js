import { ref, computed } from 'vue';

/**
 * Panier de la boutique client.
 * État partagé (module) : la pastille du panier dans l'en-tête, la boutique et
 * le tiroir panier restent synchronisés. Le contenu est conservé dans
 * localStorage pour survivre à un rafraîchissement ou à une fermeture de l'app.
 */
export const CART_STORAGE_KEY = 'chams_client_cart_v1';

/** Stock réellement commandable : stock physique moins les unités réservées. */
export function dispoProduit(produit) {
  return Math.max(0, Number(produit?.stock || 0) - Number(produit?.stockReserve || 0));
}

function nettoyerLigne(ligne) {
  if (!ligne || !ligne.produitId) return null;
  const qte = Math.floor(Number(ligne.qte));
  if (!Number.isFinite(qte) || qte < 1) return null;
  return {
    produitId: String(ligne.produitId),
    nom: String(ligne.nom || 'Produit'),
    categorie: String(ligne.categorie || ''),
    prixUnit: Math.max(0, Number(ligne.prixUnit) || 0),
    qte,
    max: Math.max(0, Math.floor(Number(ligne.max) || 0)),
  };
}

/** Relit le panier stocké localement (tolérant aux données corrompues). */
export function loadStoredCart() {
  if (typeof localStorage === 'undefined') return [];
  try {
    const brut = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
    if (!Array.isArray(brut)) return [];
    return brut.map(nettoyerLigne).filter(Boolean);
  } catch {
    return [];
  }
}

function saveCart() {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart.value));
  } catch {
    // Stockage indisponible (navigation privée…) : le panier reste en mémoire.
  }
}

const cart = ref(loadStoredCart());
const drawerOpen = ref(false);

export const totalArticles = computed(() => cart.value.reduce((s, i) => s + i.qte, 0));
export const cartTotal = computed(() =>
  cart.value.reduce((s, i) => s + i.qte * i.prixUnit, 0),
);

function ligneDepuisProduit(produit, stock, qte) {
  return {
    produitId: produit.id,
    nom: produit.nom || 'Produit',
    categorie: produit.categorie || '',
    prixUnit: Number(produit.prixVente) || 0,
    qte,
    max: stock,
  };
}

/**
 * Ajoute un produit au panier (quantité par défaut : 1).
 * Refuse proprement la rupture de stock et les quantités au-delà du stock.
 */
export function addToCart(produit, quantite = 1) {
  const nom = produit?.nom || 'Produit';
  const stock = dispoProduit(produit);
  if (!produit?.id || stock <= 0) {
    return { ok: false, reason: 'rupture', message: `${nom} est en rupture de stock.` };
  }
  const demande = Math.max(1, Math.floor(Number(quantite) || 1));
  const existante = cart.value.find((i) => i.produitId === produit.id);
  if (existante) {
    if (existante.qte >= stock) {
      return {
        ok: false,
        reason: 'max',
        message: `Stock maximum atteint pour ${nom} (${stock} disponible(s)).`,
      };
    }
    existante.qte = Math.min(stock, existante.qte + demande);
    existante.max = stock;
    existante.nom = produit.nom || existante.nom;
    existante.categorie = produit.categorie || '';
    existante.prixUnit = Number(produit.prixVente) || existante.prixUnit;
    saveCart();
    return { ok: true, item: existante };
  }
  const item = ligneDepuisProduit(produit, stock, Math.min(stock, demande));
  cart.value.push(item);
  saveCart();
  return { ok: true, item };
}

/** Augmente la quantité d'une ligne du panier dans la limite du stock. */
export function incrementItem(produitId) {
  const item = cart.value.find((i) => i.produitId === produitId);
  if (!item) return { ok: false, reason: 'absent' };
  if (item.qte >= item.max) {
    return {
      ok: false,
      reason: 'max',
      message: `Stock maximum atteint pour ${item.nom} (${item.max} disponible(s)).`,
    };
  }
  item.qte++;
  saveCart();
  return { ok: true, item };
}

/** Diminue la quantité ; retire la ligne lorsqu'elle tombe à zéro. */
export function decrementItem(produitId) {
  const index = cart.value.findIndex((i) => i.produitId === produitId);
  if (index === -1) return { ok: false, reason: 'absent' };
  if (cart.value[index].qte > 1) cart.value[index].qte--;
  else cart.value.splice(index, 1);
  saveCart();
  return { ok: true };
}

export function removeItem(produitId) {
  const index = cart.value.findIndex((i) => i.produitId === produitId);
  if (index === -1) return false;
  cart.value.splice(index, 1);
  saveCart();
  return true;
}

export function clearCart() {
  cart.value = [];
  saveCart();
}

/**
 * Recale le panier sur le catalogue réel (prix, stock disponible, produits retirés).
 * Retourne les produits retirés et ceux dont la quantité a été réduite.
 */
export function syncCartWithCatalog(produits) {
  const resultat = { retires: [], ajustes: [] };
  if (!Array.isArray(produits) || !cart.value.length) return resultat;

  const parId = new Map(produits.map((p) => [p.id, p]));
  const suivantes = [];
  for (const item of cart.value) {
    const produit = parId.get(item.produitId);
    if (!produit) {
      resultat.retires.push(item.nom);
      continue;
    }
    const stock = dispoProduit(produit);
    if (stock <= 0) {
      resultat.retires.push(produit.nom || item.nom);
      continue;
    }
    const qte = Math.min(item.qte, stock);
    if (qte < item.qte) resultat.ajustes.push(produit.nom || item.nom);
    suivantes.push(ligneDepuisProduit(produit, stock, qte));
  }

  const modifie =
    resultat.retires.length > 0 ||
    resultat.ajustes.length > 0 ||
    suivantes.some((ligne, i) => {
      const ancienne = cart.value[i];
      return (
        !ancienne ||
        ancienne.qte !== ligne.qte ||
        ancienne.max !== ligne.max ||
        ancienne.prixUnit !== ligne.prixUnit ||
        ancienne.nom !== ligne.nom ||
        ancienne.categorie !== ligne.categorie
      );
    });
  if (modifie) {
    cart.value = suivantes;
    saveCart();
  }
  return resultat;
}

export function openCart() {
  drawerOpen.value = true;
}

export function closeCart() {
  drawerOpen.value = false;
}

export function toggleCart() {
  drawerOpen.value = !drawerOpen.value;
}

/** Vide le panier et oublie le stockage local (déconnexion, tests). */
export function resetClientCart() {
  cart.value = [];
  drawerOpen.value = false;
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(CART_STORAGE_KEY);
  } catch {
    // Rien à nettoyer.
  }
}

export function useClientCart() {
  return {
    cart,
    drawerOpen,
    totalArticles,
    cartTotal,
    addToCart,
    incrementItem,
    decrementItem,
    removeItem,
    clearCart,
    syncCartWithCatalog,
    openCart,
    closeCart,
    toggleCart,
  };
}
