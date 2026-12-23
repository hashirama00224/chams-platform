import { describe, it, expect, vi } from 'vitest';

async function freshCart() {
  vi.resetModules();
  localStorage.clear();
  return import('../src/composables/useClientCart.js');
}

const produit = (over = {}) => ({
  id: 'p-1',
  nom: 'AXE Deo Africa',
  categorie: 'Déodorant',
  prixVente: 2170,
  stock: 10,
  stockReserve: 2,
  ...over,
});

describe('Panier client — disponibilité', () => {
  it('calcule le stock commandable (stock − réservé), jamais négatif', async () => {
    const { dispoProduit } = await freshCart();
    expect(dispoProduit(produit())).toBe(8);
    expect(dispoProduit(produit({ stock: 3, stockReserve: 5 }))).toBe(0);
    expect(dispoProduit({})).toBe(0);
    expect(dispoProduit(null)).toBe(0);
  });
});

describe('Panier client — ajout et quantités', () => {
  it('ajoute un produit, cumule les quantités et calcule les totaux', async () => {
    const { useClientCart, addToCart } = await freshCart();
    const { cart, totalArticles, cartTotal } = useClientCart();
    const p = produit();

    const res = addToCart(p);
    expect(res.ok).toBe(true);
    expect(cart.value).toHaveLength(1);
    expect(cart.value[0]).toMatchObject({
      produitId: 'p-1',
      nom: 'AXE Deo Africa',
      categorie: 'Déodorant',
      prixUnit: 2170,
      qte: 1,
      max: 8,
    });
    expect(totalArticles.value).toBe(1);
    expect(cartTotal.value).toBe(2170);

    expect(addToCart(p).ok).toBe(true);
    expect(cart.value[0].qte).toBe(2);
    expect(totalArticles.value).toBe(2);
    expect(cartTotal.value).toBe(4340);
  });

  it('refuse la rupture de stock et ne dépasse jamais le stock disponible', async () => {
    const { addToCart, incrementItem, useClientCart } = await freshCart();
    const { cart } = useClientCart();

    const rupture = addToCart(produit({ id: 'p-0', nom: 'Produit vide', stock: 0, stockReserve: 0 }));
    expect(rupture.ok).toBe(false);
    expect(rupture.reason).toBe('rupture');
    expect(cart.value).toHaveLength(0);

    const p = produit({ stock: 3, stockReserve: 1 }); // 2 disponibles
    expect(addToCart(p).ok).toBe(true);
    expect(addToCart(p).ok).toBe(true);
    const trop = addToCart(p);
    expect(trop.ok).toBe(false);
    expect(trop.reason).toBe('max');
    expect(trop.message).toContain('Stock maximum atteint');
    expect(cart.value[0].qte).toBe(2);

    const inc = incrementItem('p-1');
    expect(inc.ok).toBe(false);
    expect(inc.reason).toBe('max');
    expect(cart.value[0].qte).toBe(2);
  });

  it('diminue, retire automatiquement à zéro et vide le panier', async () => {
    const { addToCart, incrementItem, decrementItem, removeItem, clearCart, useClientCart } =
      await freshCart();
    const { cart, totalArticles } = useClientCart();

    addToCart(produit());
    addToCart(produit());
    addToCart(produit());
    expect(cart.value[0].qte).toBe(3);
    expect(incrementItem('p-1').ok).toBe(true);
    expect(cart.value[0].qte).toBe(4);

    decrementItem('p-1');
    expect(cart.value[0].qte).toBe(3);
    decrementItem('p-1');
    decrementItem('p-1');
    expect(cart.value[0].qte).toBe(1);
    decrementItem('p-1');
    expect(cart.value).toHaveLength(0);
    expect(totalArticles.value).toBe(0);

    addToCart(produit());
    addToCart(produit({ id: 'p-2', nom: 'Savon', prixVente: 500 }));
    expect(removeItem('p-1')).toBe(true);
    expect(removeItem('p-1')).toBe(false);
    expect(cart.value.map((i) => i.produitId)).toEqual(['p-2']);

    clearCart();
    expect(cart.value).toHaveLength(0);
  });

  it('gère l’ouverture du tiroir panier', async () => {
    const { openCart, closeCart, toggleCart, useClientCart } = await freshCart();
    const { drawerOpen } = useClientCart();
    expect(drawerOpen.value).toBe(false);
    openCart();
    expect(drawerOpen.value).toBe(true);
    closeCart();
    expect(drawerOpen.value).toBe(false);
    toggleCart();
    expect(drawerOpen.value).toBe(true);
  });
});

describe('Panier client — persistance locale', () => {
  it('retrouve le panier après rechargement de l’application', async () => {
    const mod1 = await freshCart();
    mod1.addToCart(produit(), 2);
    expect(JSON.parse(localStorage.getItem(mod1.CART_STORAGE_KEY))).toHaveLength(1);

    vi.resetModules();
    const mod2 = await import('../src/composables/useClientCart.js');
    const { cart, totalArticles, cartTotal } = mod2.useClientCart();
    expect(cart.value).toHaveLength(1);
    expect(cart.value[0]).toMatchObject({ produitId: 'p-1', qte: 2, max: 8 });
    expect(totalArticles.value).toBe(2);
    expect(cartTotal.value).toBe(4340);
  });

  it('ignore un stockage corrompu', async () => {
    vi.resetModules();
    localStorage.setItem('chams_client_cart_v1', '{pas du json');
    const mod = await import('../src/composables/useClientCart.js');
    expect(mod.useClientCart().cart.value).toEqual([]);

    vi.resetModules();
    localStorage.setItem('chams_client_cart_v1', JSON.stringify([{ qte: 0 }, null, { produitId: 'x' }]));
    const mod2 = await import('../src/composables/useClientCart.js');
    expect(mod2.useClientCart().cart.value).toEqual([]);
  });

  it('resetClientCart vide le panier et le stockage (déconnexion)', async () => {
    const mod = await freshCart();
    mod.addToCart(produit());
    mod.resetClientCart();
    expect(mod.useClientCart().cart.value).toEqual([]);
    expect(localStorage.getItem(mod.CART_STORAGE_KEY)).toBeNull();
  });
});

describe('Panier client — synchronisation avec le catalogue', () => {
  it('retire les produits disparus ou en rupture et ajuste les quantités au stock', async () => {
    const { addToCart, syncCartWithCatalog, useClientCart } = await freshCart();
    const { cart, totalArticles, cartTotal } = useClientCart();

    addToCart(produit({ id: 'disparu', nom: 'Produit supprimé', stock: 10, stockReserve: 0 }));
    addToCart(produit({ id: 'rupture', nom: 'Produit en rupture', stock: 10, stockReserve: 0 }));
    addToCart(produit({ id: 'clamp', nom: 'Produit limité', prixVente: 1000, stock: 10, stockReserve: 0 }), 4);
    addToCart(produit({ id: 'ok', nom: 'Produit stable', prixVente: 500, stock: 10, stockReserve: 0 }), 2);
    expect(totalArticles.value).toBe(8);

    const catalogue = [
      produit({ id: 'rupture', nom: 'Produit en rupture', stock: 5, stockReserve: 5 }),
      produit({ id: 'clamp', nom: 'Produit limité (nouveau nom)', prixVente: 1200, stock: 3, stockReserve: 1 }),
      produit({ id: 'ok', nom: 'Produit stable', prixVente: 500, stock: 10, stockReserve: 0 }),
    ];
    const res = syncCartWithCatalog(catalogue);

    expect(res.retires).toEqual(['Produit supprimé', 'Produit en rupture']);
    expect(res.ajustes).toEqual(['Produit limité (nouveau nom)']);
    expect(cart.value.map((i) => i.produitId)).toEqual(['clamp', 'ok']);
    expect(cart.value[0]).toMatchObject({
      nom: 'Produit limité (nouveau nom)',
      prixUnit: 1200,
      qte: 2,
      max: 2,
    });
    expect(cart.value[1]).toMatchObject({ qte: 2, max: 10 });
    expect(totalArticles.value).toBe(4);
    expect(cartTotal.value).toBe(2 * 1200 + 2 * 500);
  });

  it('ne modifie rien quand le panier est vide', async () => {
    const { syncCartWithCatalog, useClientCart } = await freshCart();
    const res = syncCartWithCatalog([produit()]);
    expect(res).toEqual({ retires: [], ajustes: [] });
    expect(useClientCart().cart.value).toEqual([]);
  });
});
