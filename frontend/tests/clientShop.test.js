import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

const routerMock = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const routeMock = vi.hoisted(() => ({ path: '/commandes/nouvelle', query: {} }));

vi.mock('vue-router', () => ({
  useRouter: () => routerMock,
  useRoute: () => routeMock,
}));

vi.mock('../src/services/api', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

import api from '../src/services/api';
import NouvelleCommandeView from '../src/views/client/NouvelleCommandeView.vue';
import { useAuthStore } from '../src/stores/auth';
import { resetClientCart, useClientCart } from '../src/composables/useClientCart';

const PRODUITS = [
  {
    id: 'p1',
    nom: 'AXE Deo Africa',
    categorie: 'Déodorant',
    prixVente: 2170,
    stock: 10,
    stockReserve: 2, // 8 disponibles
  },
  {
    id: 'p2',
    nom: 'Savon Éclat',
    categorie: 'Hygiène',
    prixVente: 500,
    stock: 3,
    stockReserve: 0, // 3 disponibles
  },
  {
    id: 'p3',
    nom: 'Produit Rupture',
    categorie: 'Hygiène',
    prixVente: 900,
    stock: 2,
    stockReserve: 2, // rupture
  },
];

const compact = (texte) => String(texte).replace(/[\s\u00a0\u202f]/g, '');

async function mountView() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.$patch({ user: { prenom: 'Harlem', nom: 'Test', role: 'CLIENT' } });
  api.get.mockResolvedValue({ data: { data: PRODUITS } });
  const wrapper = mount(NouvelleCommandeView, { global: { plugins: [pinia] } });
  await flushPromises();
  return wrapper;
}

function carte(wrapper, nom) {
  return wrapper.findAll('.product-card').find((c) => c.find('.product-name').text() === nom);
}

describe('Boutique client — catalogue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetClientCart();
    routeMock.query = {};
  });

  it('affiche les produits, les disponibilités et un état de rupture clair', async () => {
    const wrapper = await mountView();

    expect(wrapper.text()).toContain('Bonjour Harlem');
    expect(wrapper.findAll('.product-card')).toHaveLength(3);

    const axe = carte(wrapper, 'AXE Deo Africa');
    expect(compact(axe.find('.product-price').text())).toBe('2170FCFA');
    expect(axe.find('.product-add').exists()).toBe(true);
    expect(axe.text()).toContain('En stock');

    const savon = carte(wrapper, 'Savon Éclat');
    expect(savon.text()).toContain('Plus que 3 en stock');

    const rupture = carte(wrapper, 'Produit Rupture');
    expect(rupture.find('.product-add').exists()).toBe(false);
    expect(rupture.find('.product-out').text()).toBe('Indisponible');
    expect(rupture.text()).toContain('Rupture de stock');
    wrapper.unmount();
  });

  it('filtre par recherche sans tenir compte des accents et par catégorie', async () => {
    const wrapper = await mountView();

    await wrapper.find('.shop-search input').setValue('eclat');
    expect(wrapper.findAll('.product-card')).toHaveLength(1);
    expect(wrapper.find('.product-name').text()).toBe('Savon Éclat');

    await wrapper.find('.shop-search input').setValue('');
    const chips = wrapper.findAll('.shop-chip');
    const hygiene = chips.find((b) => b.text().includes('Hygiène'));
    await hygiene.trigger('click');
    expect(wrapper.findAll('.product-card').map((c) => c.find('.product-name').text())).toEqual([
      'Savon Éclat',
      'Produit Rupture',
    ]);

    await hygiene.trigger('click'); // filtre déjà actif → on reste sur Hygiène
    expect(wrapper.findAll('.product-card')).toHaveLength(2);
    await wrapper.findAll('.shop-chip')[0].trigger('click');
    expect(wrapper.findAll('.product-card')).toHaveLength(3);

    await wrapper.find('.shop-search input').setValue('introuvable');
    expect(wrapper.find('.shop-state').exists()).toBe(true);
    expect(wrapper.find('.shop-state').text()).toContain('Aucun produit trouvé');
    wrapper.unmount();
  });

  it('trie par prix croissant', async () => {
    const wrapper = await mountView();
    await wrapper.find('.shop-sort select').setValue('prix-asc');
    expect(wrapper.findAll('.product-name').map((n) => n.text())).toEqual([
      'Savon Éclat',
      'Produit Rupture',
      'AXE Deo Africa',
    ]);
    wrapper.unmount();
  });
});

describe('Boutique client — panier toujours visible', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetClientCart();
    routeMock.query = {};
  });

  it('ajoute au panier et met à jour la carte, le panier et le total sans changer de page', async () => {
    const wrapper = await mountView();
    const axe = carte(wrapper, 'AXE Deo Africa');

    await axe.find('.product-add').trigger('click');

    // La carte passe en mode quantité
    const stepper = carte(wrapper, 'AXE Deo Africa').find('.qty-stepper');
    expect(stepper.exists()).toBe(true);
    expect(stepper.find('.qty-val').text()).toBe('1');
    expect(carte(wrapper, 'AXE Deo Africa').find('.product-in-cart-badge').text()).toContain('1 au panier');

    // Le panier latéral affiche la ligne et le total immédiatement
    expect(wrapper.find('.cart-empty').exists()).toBe(false);
    expect(wrapper.findAll('.cart-line')).toHaveLength(1);
    expect(wrapper.find('.cart-count').text()).toBe('1');
    expect(compact(wrapper.find('.cart-line-total').text())).toBe('2170FCFA');
    expect(compact(wrapper.find('.cart-total-row strong').text())).toBe('2170FCFA');

    // Le bouton + de la carte augmente la quantité et le total
    await stepper.findAll('button')[1].trigger('click');
    expect(carte(wrapper, 'AXE Deo Africa').find('.qty-val').text()).toBe('2');
    expect(compact(wrapper.find('.cart-total-row strong').text())).toBe('4340FCFA');
    expect(wrapper.find('.cart-bar').text()).toContain('2 articles');

    // Le − du panier diminue puis retire la ligne
    const ligne = wrapper.find('.cart-line');
    await ligne.find('.qty-stepper button').trigger('click');
    expect(wrapper.find('.cart-count').text()).toBe('1');
    expect(compact(wrapper.find('.cart-total-row strong').text())).toBe('2170FCFA');
    await wrapper.find('.cart-line .qty-stepper button').trigger('click');
    expect(wrapper.find('.cart-line').exists()).toBe(false);
    expect(wrapper.find('.cart-empty').exists()).toBe(true);
    expect(wrapper.find('.cart-bar').exists()).toBe(false);
    wrapper.unmount();
  });

  it('bloque l’ajout au-delà du stock disponible', async () => {
    const wrapper = await mountView();
    const savon = carte(wrapper, 'Savon Éclat');

    for (let i = 0; i < 3; i++) {
      await carte(wrapper, 'Savon Éclat').find('.qty-stepper button:last-child, .product-add').trigger('click');
    }
    // 3 unités maximum : le bouton + de la carte est désactivé
    const plus = carte(wrapper, 'Savon Éclat').findAll('.qty-stepper button')[1];
    expect(plus.attributes('disabled')).toBeDefined();
    expect(wrapper.find('.cart-count').text()).toBe('3');
    expect(compact(wrapper.find('.cart-total-row strong').text())).toBe('1500FCFA');

    // Le + du panier est aussi bloqué et laisse la quantité intacte
    const plusPanier = wrapper.find('.cart-line .qty-stepper button:last-child');
    expect(plusPanier.attributes('disabled')).toBeDefined();
    expect(wrapper.find('.cart-line .qty-val').text()).toBe('3');
    wrapper.unmount();
  });

  it('ouvre le tiroir panier (mobile), le ferme avec Échap et le bouton Vider demande confirmation', async () => {
    const wrapper = await mountView();
    await carte(wrapper, 'AXE Deo Africa').find('.product-add').trigger('click');

    await wrapper.find('.cart-bar-btn').trigger('click');
    expect(wrapper.find('.cart-aside').classes()).toContain('is-open');
    expect(wrapper.find('.cart-backdrop').classes()).toContain('show');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await flushPromises();
    expect(wrapper.find('.cart-aside').classes()).not.toContain('is-open');

    // Vider : premier clic = demande de confirmation, second clic = panier vidé
    const vider = wrapper.find('.cart-clear');
    await vider.trigger('click');
    expect(vider.text()).toBe('Confirmer ?');
    expect(wrapper.findAll('.cart-line')).toHaveLength(1);
    await vider.trigger('click');
    expect(wrapper.find('.cart-line').exists()).toBe(false);
    expect(wrapper.find('.cart-empty').exists()).toBe(true);
    wrapper.unmount();
  });

  it('envoie la commande au serveur, vide le panier et redirige vers Mes commandes', async () => {
    api.post.mockResolvedValue({ data: { id: 'cmd-1' } });
    const wrapper = await mountView();

    await carte(wrapper, 'AXE Deo Africa').find('.product-add').trigger('click');
    await carte(wrapper, 'AXE Deo Africa').find('.qty-stepper button:last-child').trigger('click');
    await carte(wrapper, 'Savon Éclat').find('.product-add').trigger('click');
    await wrapper.find('#cart-notes').setValue('Livrer le matin');

    expect(api.post).not.toHaveBeenCalled();
    await wrapper.find('.cart-submit').trigger('click');
    await flushPromises();

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith('/commandes', {
      lignes: [
        { produitId: 'p1', qte: 2 },
        { produitId: 'p2', qte: 1 },
      ],
      notes: 'Livrer le matin',
    });
    expect(routerMock.push).toHaveBeenCalledWith('/commandes');
    expect(useClientCart().cart.value).toEqual([]);
    expect(wrapper.find('.cart-line').exists()).toBe(false);
    wrapper.unmount();
  });

  it('affiche l’erreur du serveur dans le panier sans vider la sélection', async () => {
    api.post.mockRejectedValue({
      response: { data: { message: 'Stock insuffisant pour AXE Deo Africa' } },
    });
    const wrapper = await mountView();
    await carte(wrapper, 'AXE Deo Africa').find('.product-add').trigger('click');
    await wrapper.find('.cart-submit').trigger('click');
    await flushPromises();

    expect(wrapper.find('.cart-error').text()).toContain('Stock insuffisant pour AXE Deo Africa');
    expect(wrapper.findAll('.cart-line')).toHaveLength(1);
    expect(useClientCart().cart.value).toHaveLength(1);
    expect(routerMock.push).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('recalcule le panier quand le catalogue a changé depuis la dernière visite', async () => {
    useClientCart().addToCart({
      id: 'p3',
      nom: 'Produit Rupture',
      categorie: 'Hygiène',
      prixVente: 900,
      stock: 5,
      stockReserve: 0,
    });
    const wrapper = await mountView();

    expect(wrapper.find('.cart-empty').exists()).toBe(true);
    expect(useClientCart().cart.value).toEqual([]);
    wrapper.unmount();
  });
});
