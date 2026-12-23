<template>
  <div class="shop-store">
    <section class="shop-catalog" aria-label="Catalogue produits">
      <!-- Accueil -->
      <header class="shop-hero">
        <div class="shop-hero-copy">
          <span class="shop-hero-eyebrow">
            <AppIcon name="sparkles" :size="13" /> Boutique en ligne
          </span>
          <h1>{{ salutation }} 👋</h1>
          <p>Vos produits sont prêts. Ajoutez-les au panier, le total se met à jour instantanément.</p>
        </div>
        <div v-if="!loading && !loadError" class="shop-hero-stats">
          <div class="shop-hero-stat">
            <strong>{{ produitsDisponibles }}</strong>
            <span>produit(s) en stock</span>
          </div>
          <div class="shop-hero-stat">
            <strong>{{ categories.length }}</strong>
            <span>catégorie(s)</span>
          </div>
        </div>
      </header>

      <!-- Recherche + tri -->
      <div class="shop-controls">
        <div class="shop-search">
          <AppIcon name="search" :size="18" />
          <input
            v-model="search"
            type="search"
            placeholder="Rechercher un produit, une catégorie…"
            aria-label="Rechercher un produit"
            autocomplete="off"
          />
          <button
            v-if="search"
            type="button"
            class="shop-search-clear"
            aria-label="Effacer la recherche"
            @click="search = ''"
          >
            <AppIcon name="x" :size="13" />
          </button>
        </div>
        <label class="shop-sort">
          <span class="sr-only">Trier les produits</span>
          <select v-model="sortBy" aria-label="Trier les produits">
            <option value="dispo">Disponibles d’abord</option>
            <option value="prix-asc">Prix croissant</option>
            <option value="prix-desc">Prix décroissant</option>
            <option value="nom">Nom (A → Z)</option>
          </select>
          <AppIcon name="chevron-down" :size="15" />
        </label>
      </div>

      <!-- Catégories -->
      <div
        v-if="categories.length > 1"
        class="shop-chips"
        role="group"
        aria-label="Filtrer par catégorie"
      >
        <button
          type="button"
          class="shop-chip"
          :class="{ 'is-active': categorieActive === '' }"
          :aria-pressed="categorieActive === ''"
          @click="categorieActive = ''"
        >
          Tous <span>{{ produits.length }}</span>
        </button>
        <button
          v-for="c in categories"
          :key="c.nom"
          type="button"
          class="shop-chip"
          :class="{ 'is-active': categorieActive === c.nom }"
          :aria-pressed="categorieActive === c.nom"
          @click="categorieActive = c.nom"
        >
          {{ c.nom }} <span>{{ c.nb }}</span>
        </button>
      </div>

      <!-- Chargement -->
      <div
        v-if="loading"
        class="product-grid"
        aria-busy="true"
        aria-label="Chargement du catalogue"
      >
        <div
          v-for="n in 8"
          :key="n"
          class="product-card product-skeleton"
          aria-hidden="true"
        >
          <div class="sk sk-cover" />
          <div class="sk-body">
            <div class="sk sk-line w-70" />
            <div class="sk sk-line tall" />
            <div class="sk sk-line w-45" />
            <div class="sk sk-btn" />
          </div>
        </div>
      </div>

      <!-- Erreur de chargement -->
      <div v-else-if="loadError" class="shop-state" role="alert">
        <span class="shop-state-icon is-danger">
          <AppIcon name="alert-triangle" :size="24" />
        </span>
        <strong>Catalogue indisponible</strong>
        <p>{{ loadError }}</p>
        <button type="button" class="btn btn-primary" @click="loadProduits">
          <AppIcon name="refresh" :size="15" /> Réessayer
        </button>
      </div>

      <!-- Aucun résultat -->
      <div v-else-if="!filteredProduits.length" class="shop-state">
        <span class="shop-state-icon">
          <AppIcon name="search" :size="24" />
        </span>
        <strong>{{ produits.length ? 'Aucun produit trouvé' : 'Catalogue vide' }}</strong>
        <p>
          {{
            produits.length
              ? 'Essayez un autre mot-clé ou changez de catégorie.'
              : 'Aucun produit n’est disponible pour le moment. Revenez un peu plus tard.'
          }}
        </p>
        <button v-if="produits.length" type="button" class="btn btn-ghost" @click="resetFiltres">
          <AppIcon name="refresh" :size="14" /> Effacer les filtres
        </button>
      </div>

      <!-- Grille produits -->
      <div v-else class="product-grid">
        <article
          v-for="p in filteredProduits"
          :key="p.id"
          class="product-card"
          :class="{
            'is-out': dispo(p) <= 0,
            'in-cart': qtyInCart(p.id) > 0,
            'is-just-added': pulseId === p.id,
          }"
        >
          <div class="product-cover" :class="{ 'has-photo': imageProduit(p) && !brokenImages[p.id] }" :style="coverStyle(p)">
            <img
              v-if="imageProduit(p) && !brokenImages[p.id]"
              class="product-photo"
              :src="imageProduit(p)"
              :alt="`Photo de ${p.nom}`"
              loading="lazy"
              decoding="async"
              @error="brokenImages[p.id] = true"
            />
            <span v-else class="product-initials" aria-hidden="true">{{ initiales(p.nom) }}</span>
            <span class="product-cat">{{ p.categorie || 'Autre' }}</span>
            <span v-if="qtyInCart(p.id) > 0" class="product-in-cart-badge">
              <AppIcon name="check" :size="11" /> {{ qtyInCart(p.id) }} au panier
            </span>
          </div>

          <div class="product-body">
            <h3 class="product-name" :title="p.nom">{{ p.nom }}</h3>
            <div class="product-price">
              {{ formatMoney(p.prixVente) }} <small>FCFA</small>
            </div>
            <div v-if="dispo(p) <= 0" class="product-stock is-out-text">
              <span class="stock-dot rouge" /> Rupture de stock
            </div>
            <div v-else-if="dispo(p) <= 5" class="product-stock is-low">
              <span class="stock-dot or" /> Plus que {{ dispo(p) }} en stock
            </div>
            <div v-else class="product-stock">
              <span class="stock-dot vert" /> En stock
            </div>
          </div>

          <div class="product-action">
            <template v-if="dispo(p) > 0">
              <div v-if="qtyInCart(p.id) > 0" class="qty-stepper">
                <button
                  type="button"
                  :aria-label="`Retirer un ${p.nom} du panier`"
                  @click="diminuerProduit(p)"
                >
                  <AppIcon name="minus" :size="16" />
                </button>
                <span class="qty-val">{{ qtyInCart(p.id) }}</span>
                <button
                  type="button"
                  :disabled="qtyInCart(p.id) >= dispo(p)"
                  :aria-label="`Ajouter un ${p.nom} au panier`"
                  @click="ajouterProduit(p)"
                >
                  <AppIcon name="plus" :size="16" />
                </button>
              </div>
              <button v-else type="button" class="product-add" @click="ajouterProduit(p)">
                <AppIcon name="plus" :size="16" /> Ajouter
              </button>
            </template>
            <span v-else class="product-out">Indisponible</span>
          </div>
        </article>
      </div>

      <p class="sr-only" aria-live="polite">{{ annonce }}</p>
    </section>

    <!-- Panier : colonne collante sur ordinateur, tiroir coulissant sur mobile -->
    <aside class="cart-aside" :class="{ 'is-open': drawerOpen }" aria-label="Mon panier">
      <div class="cart-card">
        <div class="cart-head">
          <div class="cart-head-title">
            <span class="cart-head-icon"><AppIcon name="cart" :size="17" /></span>
            <h2>Mon panier</h2>
            <span v-if="totalArticles > 0" class="cart-count">{{ totalArticles }}</span>
          </div>
          <div class="cart-head-actions">
            <button
              v-if="cart.length"
              type="button"
              class="cart-clear"
              :class="{ 'is-armed': clearArmed }"
              @click="demanderViderPanier"
            >
              {{ clearArmed ? 'Confirmer ?' : 'Vider' }}
            </button>
            <button type="button" class="cart-close" aria-label="Fermer le panier" @click="closeCart">
              <AppIcon name="x" :size="18" />
            </button>
          </div>
        </div>

        <div v-if="!cart.length" class="cart-empty">
          <span class="cart-empty-icon"><AppIcon name="cart" :size="26" /></span>
          <strong>Votre panier est vide</strong>
          <p>Touchez « Ajouter » sur un produit : il apparaît ici aussitôt.</p>
          <button type="button" class="btn btn-ghost btn-sm cart-empty-discover" @click="closeCart">
            <AppIcon name="store" :size="14" /> Voir les produits
          </button>
        </div>

        <template v-else>
          <div class="cart-lines">
            <div v-for="item in cart" :key="item.produitId" class="cart-line">
              <div class="cart-line-main">
                <strong>{{ item.nom }}</strong>
                <small>{{ formatMoney(item.prixUnit) }} FCFA / unité</small>
              </div>
              <div class="cart-line-row">
                <div class="qty-stepper qty-stepper-sm">
                  <button
                    type="button"
                    :aria-label="`Diminuer la quantité de ${item.nom}`"
                    @click="diminuerLigne(item)"
                  >
                    <AppIcon name="minus" :size="14" />
                  </button>
                  <span class="qty-val">{{ item.qte }}</span>
                  <button
                    type="button"
                    :disabled="item.qte >= item.max"
                    :aria-label="`Augmenter la quantité de ${item.nom}`"
                    @click="augmenterLigne(item)"
                  >
                    <AppIcon name="plus" :size="14" />
                  </button>
                </div>
                <strong class="cart-line-total">
                  {{ formatMoney(item.qte * item.prixUnit) }} FCFA
                </strong>
                <button
                  type="button"
                  class="cart-line-remove"
                  :aria-label="`Retirer ${item.nom} du panier`"
                  @click="retirerLigne(item)"
                >
                  <AppIcon name="trash" :size="15" />
                </button>
              </div>
              <small v-if="item.qte >= item.max" class="cart-line-max">
                Stock maximum atteint ({{ item.max }})
              </small>
            </div>
          </div>

          <div class="cart-extra">
            <div class="cart-notes">
              <label for="cart-notes">Note pour la commande <span>(facultatif)</span></label>
              <textarea
                id="cart-notes"
                v-model="notes"
                rows="2"
                placeholder="Ex. livraison le matin, précisions de préparation…"
              />
            </div>

            <div class="cart-delivery">
              <span class="cart-delivery-label" id="cart-delivery-label">Mode de réception</span>
              <div class="cart-delivery-options" role="radiogroup" aria-labelledby="cart-delivery-label">
                <button
                  type="button"
                  class="cart-delivery-option"
                  :class="{ 'is-active': modeLivraison === 'RETRAIT' }"
                  role="radio"
                  :aria-checked="modeLivraison === 'RETRAIT'"
                  @click="changerModeLivraison('RETRAIT')"
                >
                  <AppIcon name="store" :size="15" />
                  <span><strong>Retrait en boutique</strong><small>Sans frais, venez récupérer</small></span>
                </button>
                <button
                  type="button"
                  class="cart-delivery-option"
                  :class="{ 'is-active': modeLivraison === 'LIVRAISON' }"
                  role="radio"
                  :aria-checked="modeLivraison === 'LIVRAISON'"
                  @click="changerModeLivraison('LIVRAISON')"
                >
                  <AppIcon name="truck" :size="15" />
                  <span><strong>Livraison à domicile</strong><small>Nous vous livrons l’adresse</small></span>
                </button>
              </div>

              <div v-if="modeLivraison === 'LIVRAISON'" class="cart-delivery-fields">
                <div class="cart-notes">
                  <label for="cart-adresse">Adresse de livraison <span>(obligatoire)</span></label>
                  <input
                    id="cart-adresse"
                    v-model="adresseLivraison"
                    type="text"
                    maxlength="255"
                    placeholder="Quartier, rue, point de repère…"
                    autocomplete="street-address"
                  />
                </div>
                <div class="cart-notes">
                  <label for="cart-telephone">Téléphone à joindre <span>(facultatif)</span></label>
                  <input
                    id="cart-telephone"
                    v-model="telephoneLivraison"
                    type="tel"
                    inputmode="tel"
                    maxlength="30"
                    placeholder="Ex. 07 00 00 00 00"
                    autocomplete="tel"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="cart-checkout">
            <div class="cart-summary">
              <div class="cart-summary-row">
                <span>Sous-total · {{ totalArticles }} article{{ totalArticles > 1 ? 's' : '' }}</span>
                <span>{{ formatMoney(cartTotal) }} FCFA</span>
              </div>
              <div class="cart-total-row">
                <span>Total</span>
                <strong>{{ formatMoney(cartTotal) }} FCFA</strong>
              </div>
            </div>
            <p class="cart-hint">
              <AppIcon name="shield" :size="13" />
              <span>Le montant final (remise éventuelle) est confirmé à la validation.</span>
            </p>
            <div v-if="orderError" class="alert alert-rouge cart-error" role="alert">
              <AppIcon name="alert-triangle" :size="16" />
              <span>{{ orderError }}</span>
            </div>
            <button
              type="button"
              class="btn btn-primary cart-submit"
              :disabled="submitting || !cart.length"
              @click="submitOrder"
            >
              <AppIcon :name="submitting ? 'clock' : 'check-circle'" :size="16" />
              {{ submitting ? 'Envoi en cours…' : 'Valider la commande' }}
            </button>
          </div>
        </template>
      </div>
    </aside>

    <div
      class="cart-backdrop"
      :class="{ show: drawerOpen }"
      aria-hidden="true"
      @click="closeCart"
    />

    <!-- Barre panier mobile : le total et le bouton restent à portée de pouce -->
    <div v-if="totalArticles > 0" class="cart-bar">
      <div class="cart-bar-info">
        <span class="cart-bar-count">
          <AppIcon name="cart" :size="14" /> {{ totalArticles }} article{{ totalArticles > 1 ? 's' : '' }}
        </span>
        <strong>{{ formatMoney(cartTotal) }} FCFA</strong>
      </div>
      <button type="button" class="btn btn-primary cart-bar-btn" @click="openCart">
        Voir mon panier <AppIcon name="chevron-right" :size="15" />
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../../stores/auth';
import api from '../../services/api';
import { useToast } from '../../composables/useToast';
import { resolveImageUrl } from '../../utils/images';
import {
  useClientCart,
  dispoProduit as dispo,
  syncCartWithCatalog,
} from '../../composables/useClientCart';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
const { toast } = useToast();

const {
  cart,
  drawerOpen,
  totalArticles,
  cartTotal,
  addToCart,
  incrementItem,
  decrementItem,
  removeItem,
  clearCart,
  openCart,
  closeCart,
} = useClientCart();

const produits = ref([]);
const loading = ref(true);
const loadError = ref('');
const search = ref('');
const categorieActive = ref('');
const sortBy = ref('dispo');
const notes = ref('');
const submitting = ref(false);
const orderError = ref('');
const annonce = ref('');
const pulseId = ref('');
const clearArmed = ref(false);
const brokenImages = ref({});
const modeLivraison = ref('RETRAIT');
const adresseLivraison = ref('');
const telephoneLivraison = ref('');
let pulseTimer = null;
let clearTimer = null;

function imageProduit(p) {
  return resolveImageUrl(p?.imageUrl);
}

/** Pré-remplit l'adresse et le téléphone de livraison depuis le profil client. */
async function chargerCoordonneesClient() {
  try {
    const { data } = await api.get('/auth/profile');
    const client = data?.client;
    if (!client) return;
    if (!telephoneLivraison.value && client.tel) telephoneLivraison.value = client.tel;
    if (!adresseLivraison.value && (client.adresse || client.quartier || client.commune)) {
      adresseLivraison.value = [client.adresse, client.quartier, client.commune]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
        .join(', ');
    }
  } catch {
    // Coordonnées facultatives : le client peut saisir son adresse manuellement.
  }
}

function changerModeLivraison(mode) {
  modeLivraison.value = mode;
  orderError.value = '';
}

const salutation = computed(() => {
  const prenom = auth.user?.prenom ? String(auth.user.prenom).trim() : '';
  return prenom ? `Bonjour ${prenom}` : 'Bonjour';
});

const produitsDisponibles = computed(() => produits.value.filter((p) => dispo(p) > 0).length);

const categories = computed(() => {
  const compteur = new Map();
  for (const p of produits.value) {
    const nom = p.categorie || 'Autre';
    compteur.set(nom, (compteur.get(nom) || 0) + 1);
  }
  return [...compteur.entries()]
    .map(([nom, nb]) => ({ nom, nb }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }));
});

function normaliserTexte(valeur) {
  return String(valeur || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const filteredProduits = computed(() => {
  const q = normaliserTexte(search.value.trim());
  const liste = produits.value.filter((p) => {
    if (categorieActive.value && (p.categorie || 'Autre') !== categorieActive.value) return false;
    if (!q) return true;
    return (
      normaliserTexte(p.nom).includes(q) ||
      normaliserTexte(p.categorie || 'Autre').includes(q)
    );
  });
  const tri = sortBy.value;
  return [...liste].sort((a, b) => {
    if (tri === 'prix-asc') return Number(a.prixVente) - Number(b.prixVente);
    if (tri === 'prix-desc') return Number(b.prixVente) - Number(a.prixVente);
    if (tri === 'nom') {
      return String(a.nom || '').localeCompare(String(b.nom || ''), 'fr', { sensitivity: 'base' });
    }
    const da = dispo(a) > 0 ? 0 : 1;
    const db = dispo(b) > 0 ? 0 : 1;
    if (da !== db) return da - db;
    return String(a.nom || '').localeCompare(String(b.nom || ''), 'fr', { sensitivity: 'base' });
  });
});

const COULEURS_COUVERTURE = [
  ['#3D5AFE', '#8B5CF6'],
  ['#0EA5E9', '#3D5AFE'],
  ['#8B5CF6', '#EC4899'],
  ['#F59E0B', '#EF4444'],
  ['#10B981', '#0EA5E9'],
  ['#6366F1', '#22D3EE'],
];

function empreinte(texte) {
  let hash = 0;
  const valeur = String(texte || '');
  for (let i = 0; i < valeur.length; i++) hash = (hash * 31 + valeur.charCodeAt(i)) >>> 0;
  return hash;
}

function coverStyle(p) {
  const [a, b] = COULEURS_COUVERTURE[empreinte(p?.nom) % COULEURS_COUVERTURE.length];
  return { background: `linear-gradient(135deg, ${a}, ${b})` };
}

function initiales(nom) {
  const mots = String(nom || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!mots.length) return '?';
  return mots
    .slice(0, 2)
    .map((mot) => mot[0])
    .join('')
    .toUpperCase();
}

function qtyInCart(produitId) {
  return cart.value.find((i) => i.produitId === produitId)?.qte || 0;
}

async function loadProduits() {
  loading.value = true;
  loadError.value = '';
  try {
    const { data } = await api.get('/produits?limit=500');
    produits.value = Array.isArray(data?.data) ? data.data : [];
    if (categorieActive.value && !categories.value.some((c) => c.nom === categorieActive.value)) {
      categorieActive.value = '';
    }
    const { retires, ajustes } = syncCartWithCatalog(produits.value);
    const morceaux = [];
    if (retires.length) morceaux.push(`${retires.length} produit(s) retiré(s) car indisponible(s)`);
    if (ajustes.length) morceaux.push('quantité ajustée au stock disponible');
    if (morceaux.length) {
      toast({ type: 'warning', message: `Panier mis à jour : ${morceaux.join(' et ')}.` });
    }
  } catch (err) {
    console.error(err);
    loadError.value =
      err.response?.data?.message ||
      'Impossible de charger le catalogue. Vérifiez votre connexion puis réessayez.';
  } finally {
    loading.value = false;
  }
}

function signalerAjout(p) {
  annonce.value = `${p.nom} ajouté au panier (${qtyInCart(p.id)}).`;
  pulseId.value = p.id;
  if (pulseTimer) clearTimeout(pulseTimer);
  pulseTimer = setTimeout(() => {
    pulseId.value = '';
  }, 380);
}

function ajouterProduit(p) {
  orderError.value = '';
  const res = addToCart(p);
  if (!res.ok) {
    if (res.message) toast({ type: 'warning', message: res.message });
    return;
  }
  signalerAjout(p);
}

function diminuerProduit(p) {
  orderError.value = '';
  decrementItem(p.id);
  annonce.value = qtyInCart(p.id)
    ? `${p.nom} : ${qtyInCart(p.id)} au panier.`
    : `${p.nom} retiré du panier.`;
}

function augmenterLigne(item) {
  orderError.value = '';
  const res = incrementItem(item.produitId);
  if (!res.ok) {
    if (res.message) toast({ type: 'warning', message: res.message });
    return;
  }
  annonce.value = `${item.nom} : ${res.item.qte} au panier.`;
}

function diminuerLigne(item) {
  orderError.value = '';
  decrementItem(item.produitId);
  annonce.value = qtyInCart(item.produitId)
    ? `${item.nom} : ${qtyInCart(item.produitId)} au panier.`
    : `${item.nom} retiré du panier.`;
}

function retirerLigne(item) {
  orderError.value = '';
  removeItem(item.produitId);
  annonce.value = `${item.nom} retiré du panier.`;
}

function demanderViderPanier() {
  if (!cart.value.length) return;
  if (!clearArmed.value) {
    clearArmed.value = true;
    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
      clearArmed.value = false;
    }, 3000);
    return;
  }
  if (clearTimer) clearTimeout(clearTimer);
  clearArmed.value = false;
  clearCart();
  notes.value = '';
  orderError.value = '';
  annonce.value = 'Panier vidé.';
}

function resetFiltres() {
  search.value = '';
  categorieActive.value = '';
}

function messageErreur(err) {
  const msg = err.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' · ');
  return msg || err.message || 'Erreur inconnue.';
}

async function submitOrder() {
  if (!cart.value.length || submitting.value) return;
  orderError.value = '';

  if (loading.value) {
    orderError.value = 'Le catalogue est en cours de chargement. Patientez un instant.';
    return;
  }
  if (loadError.value) {
    orderError.value =
      'Le catalogue n’est pas chargé : impossible de vérifier les stocks. Réessayez.';
    return;
  }

  // Vérifier une dernière fois les stocks disponibles côté catalogue
  for (const item of cart.value) {
    const produit = produits.value.find((p) => p.id === item.produitId);
    if (!produit) {
      orderError.value = `${item.nom} n’est plus disponible dans le catalogue. Retirez-le de votre panier.`;
      return;
    }
    const stock = dispo(produit);
    if (stock <= 0) {
      orderError.value = `${item.nom} est en rupture de stock. Retirez-le de votre panier.`;
      return;
    }
    if (item.qte > stock) {
      syncCartWithCatalog(produits.value);
      orderError.value = `Il ne reste que ${stock} unité(s) de ${item.nom}. La quantité du panier a été ajustée.`;
      return;
    }
  }

  if (modeLivraison.value === 'LIVRAISON') {
    const adresse = String(adresseLivraison.value || '').trim();
    if (adresse.length < 5) {
      orderError.value =
        'Indiquez une adresse de livraison complète (quartier, rue, point de repère) pour une livraison à domicile.';
      return;
    }
    const tel = String(telephoneLivraison.value || '').trim();
    if (tel && !/^[0-9+\s().-]{6,30}$/.test(tel)) {
      orderError.value = 'Numéro de téléphone invalide (chiffres, espaces, +, -, parenthèses).';
      return;
    }
  }

  submitting.value = true;
  try {
    // Le serveur calcule le client (JWT), les prix, la remise, le total et le statut.
    const payload = {
      lignes: cart.value.map((i) => ({ produitId: i.produitId, qte: i.qte })),
      notes: notes.value,
    };
    if (modeLivraison.value === 'LIVRAISON') {
      payload.modeLivraison = 'LIVRAISON';
      payload.adresseLivraison = String(adresseLivraison.value || '').trim();
      payload.telephoneLivraison = String(telephoneLivraison.value || '').trim();
    }
    await api.post('/commandes', payload);
    toast({ type: 'success', message: 'Commande envoyée ! Elle est en attente de validation.' });
    clearCart();
    notes.value = '';
    orderError.value = '';
    closeCart();
    router.push('/commandes');
  } catch (err) {
    console.error(err);
    const texte = messageErreur(err);
    orderError.value = texte;
    toast({ type: 'danger', message: 'Commande non enregistrée : ' + texte });
  } finally {
    submitting.value = false;
  }
}

function formatMoney(n) {
  return Number(n || 0).toLocaleString('fr-FR');
}

function onKeydown(event) {
  if (event.key === 'Escape' && drawerOpen.value) closeCart();
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
  loadProduits();
  chargerCoordonneesClient();
  if (route.query?.panier) {
    openCart();
    const query = { ...route.query };
    delete query.panier;
    router.replace({ path: route.path, query });
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  if (pulseTimer) clearTimeout(pulseTimer);
  if (clearTimer) clearTimeout(clearTimer);
  closeCart();
});
</script>

<style scoped>
.shop-store {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 20px;
  align-items: start;
  max-width: 1440px;
  margin: 0 auto;
}

.shop-catalog {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* ---------- Accueil ---------- */
.shop-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  padding: 22px 24px;
  border-radius: var(--r-xl);
  border: 1px solid var(--glass-border);
  background:
    radial-gradient(120% 160% at 100% 0%, rgba(91, 124, 255, 0.32) 0%, transparent 55%),
    radial-gradient(90% 140% at 0% 100%, rgba(139, 92, 246, 0.22) 0%, transparent 60%),
    linear-gradient(135deg, rgba(38, 50, 132, 0.55) 0%, rgba(16, 23, 74, 0.72) 100%);
  box-shadow: var(--shadow-sm);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
}

.shop-hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: var(--c-accent-2);
  margin-bottom: 8px;
}

.shop-hero h1 {
  margin: 0;
  font-size: clamp(22px, 3vw, 30px);
  line-height: 1.15;
  font-weight: 800;
  letter-spacing: -0.4px;
  color: var(--c-heading);
}

.shop-hero p {
  margin: 8px 0 0;
  font-size: var(--fs-md);
  line-height: 1.55;
  color: var(--c-text-muted);
  max-width: 520px;
}

.shop-hero-stats {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.shop-hero-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 14px;
  min-width: 108px;
  border-radius: var(--r-md);
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.07);
}

.shop-hero-stat strong {
  font-size: 18px;
  font-weight: 800;
  color: var(--c-heading);
  line-height: 1.1;
}

.shop-hero-stat span {
  font-size: var(--fs-xs);
  color: var(--c-text-muted);
}

/* ---------- Recherche, tri, catégories ---------- */
.shop-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.shop-search {
  flex: 1 1 260px;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
  height: 46px;
  padding: 0 14px;
  border-radius: var(--r-pill);
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.08);
  color: var(--c-text-muted);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  transition: border-color var(--t-fast), background var(--t-fast), box-shadow var(--t-fast);
}

.shop-search:focus-within {
  border-color: rgba(143, 166, 255, 0.65);
  background: rgba(255, 255, 255, 0.11);
  box-shadow: var(--ring);
  color: var(--c-text);
}

.shop-search input {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--c-text);
  font-family: inherit;
  font-size: var(--fs-base);
  box-shadow: none;
}

.shop-search input::placeholder {
  color: var(--c-text-soft);
}

.shop-search input::-webkit-search-cancel-button {
  -webkit-appearance: none;
  appearance: none;
}

.shop-search-clear {
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.12);
  color: var(--c-text);
  cursor: pointer;
}

.shop-sort {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  margin: 0;
}

.shop-sort select {
  width: auto;
  appearance: none;
  -webkit-appearance: none;
  height: 46px;
  padding: 0 36px 0 16px;
  border-radius: var(--r-pill);
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.08);
  color: var(--c-text);
  font-family: inherit;
  font-size: var(--fs-md);
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.shop-sort select option {
  background: #131b55;
  color: #f3f5ff;
}

.shop-sort select:focus-visible {
  outline: none;
  border-color: rgba(143, 166, 255, 0.65);
  box-shadow: var(--ring);
}

.shop-sort :deep(.app-icon) {
  position: absolute;
  right: 14px;
  pointer-events: none;
  color: var(--c-text-muted);
}

.shop-chips {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 2px 4px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.shop-chips::-webkit-scrollbar {
  display: none;
}

.shop-chip {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 13px;
  border-radius: var(--r-pill);
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.06);
  color: var(--c-text-muted);
  font-family: inherit;
  font-size: var(--fs-md);
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background var(--t-fast), color var(--t-fast), border-color var(--t-fast);
}

.shop-chip span {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: var(--r-pill);
  background: rgba(255, 255, 255, 0.1);
  color: var(--c-text-muted);
}

.shop-chip:hover {
  color: var(--c-text);
  background: rgba(255, 255, 255, 0.1);
  border-color: var(--glass-border-strong);
}

.shop-chip.is-active {
  color: #fff;
  background: linear-gradient(135deg, var(--c-navy) 0%, var(--c-blue) 100%);
  border-color: rgba(255, 255, 255, 0.22);
  box-shadow: 0 6px 18px rgba(61, 90, 254, 0.35), var(--glass-gloss);
}

.shop-chip.is-active span {
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
}

/* ---------- Grille produits ---------- */
.product-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 14px;
}

.product-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-radius: var(--r-lg);
  border: 1px solid var(--glass-border);
  background: linear-gradient(170deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0.045) 100%);
  box-shadow: var(--shadow-xs);
  overflow: hidden;
  transition: transform var(--t-base), border-color var(--t-base), box-shadow var(--t-base);
}

@media (hover: hover) {
  .product-card:hover {
    transform: translateY(-3px);
    border-color: var(--glass-border-strong);
    box-shadow: var(--shadow-md);
  }
}

.product-card.in-cart {
  border-color: rgba(143, 166, 255, 0.6);
  box-shadow: 0 0 0 1px rgba(143, 166, 255, 0.25), var(--shadow-md);
}

.product-card.is-out {
  opacity: 0.72;
}

.product-card.is-out .product-cover {
  filter: saturate(0.55);
}

.product-cover {
  position: relative;
  height: 112px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  isolation: isolate;
  background: linear-gradient(135deg, #3d5afe, #8b5cf6);
}

.product-cover::before {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 18% 20%, rgba(255, 255, 255, 0.34) 0%, transparent 42%),
    radial-gradient(circle at 85% 90%, rgba(0, 0, 0, 0.28) 0%, transparent 55%);
  z-index: -1;
}

.product-cover::after {
  content: '';
  position: absolute;
  right: -22px;
  bottom: -34px;
  width: 110px;
  height: 110px;
  border-radius: 50%;
  border: 18px solid rgba(255, 255, 255, 0.12);
  z-index: -1;
}

.product-cover.has-photo::after {
  display: none;
}

.product-cover.has-photo::before {
  background: linear-gradient(180deg, rgba(8, 12, 42, 0.12) 0%, rgba(8, 12, 42, 0.34) 100%);
}

.product-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.product-initials {
  font-size: 40px;
  font-weight: 800;
  letter-spacing: 1px;
  line-height: 1;
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 6px 18px rgba(4, 8, 40, 0.4);
  user-select: none;
}

.product-cat {
  position: absolute;
  left: 8px;
  top: 8px;
  max-width: calc(100% - 16px);
  padding: 3px 8px;
  border-radius: var(--r-pill);
  background: rgba(8, 12, 42, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.product-card.in-cart .product-cat {
  max-width: calc(58% - 8px);
}

.product-in-cart-badge {
  position: absolute;
  right: 8px;
  top: 8px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: var(--r-pill);
  background: rgba(52, 211, 153, 0.92);
  color: #04231a;
  font-size: 10px;
  font-weight: 800;
  white-space: nowrap;
  box-shadow: 0 4px 10px rgba(4, 35, 26, 0.3);
  animation: badge-in 220ms ease both;
}

@keyframes badge-in {
  from {
    opacity: 0;
    transform: translateY(-3px) scale(0.92);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.product-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 11px 12px 10px;
  flex: 1 1 auto;
}

.product-name {
  margin: 0;
  font-size: var(--fs-md);
  font-weight: 700;
  line-height: 1.35;
  color: var(--c-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 2.7em;
}

.product-price {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.2px;
  color: var(--c-heading);
  white-space: nowrap;
}

.product-price small {
  font-size: 10px;
  font-weight: 700;
  color: var(--c-text-muted);
  letter-spacing: 0.3px;
  margin-left: 2px;
}

.product-stock {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  color: var(--c-text-muted);
  min-height: 16px;
}

.product-stock.is-low {
  color: var(--c-warning-strong);
}

.product-stock.is-out-text {
  color: var(--c-danger-strong);
}

.stock-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.stock-dot.vert {
  background: var(--c-success);
  box-shadow: 0 0 7px rgba(52, 211, 153, 0.7);
}

.stock-dot.or {
  background: var(--c-warning);
  box-shadow: 0 0 7px rgba(251, 191, 36, 0.65);
}

.stock-dot.rouge {
  background: var(--c-danger);
}

.product-action {
  margin-top: auto;
  padding: 2px 12px 12px;
}

.product-add {
  width: 100%;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 10px;
  border-radius: var(--r-md);
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: linear-gradient(135deg, var(--c-navy) 0%, var(--c-blue) 100%);
  color: #fff;
  font-family: inherit;
  font-size: var(--fs-md);
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(61, 90, 254, 0.32), var(--glass-gloss);
  transition: transform var(--t-fast), box-shadow var(--t-fast), filter var(--t-fast);
}

.product-add:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(61, 90, 254, 0.42), var(--glass-gloss);
}

.product-add:active {
  transform: scale(0.98);
}

.product-add:focus-visible {
  outline: none;
  box-shadow: var(--ring);
}

.product-out {
  width: 100%;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-md);
  border: 1px dashed rgba(251, 113, 133, 0.4);
  background: rgba(251, 113, 133, 0.08);
  color: var(--c-danger-strong);
  font-size: var(--fs-sm);
  font-weight: 700;
}

.qty-stepper {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 40px;
  border-radius: var(--r-md);
  border: 1px solid rgba(143, 166, 255, 0.55);
  background: rgba(61, 90, 254, 0.22);
  overflow: hidden;
}

.qty-stepper button {
  width: 40px;
  height: 100%;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: #fff;
  cursor: pointer;
  transition: background var(--t-fast);
}

.qty-stepper button:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.14);
}

.qty-stepper button:active:not(:disabled) {
  background: rgba(255, 255, 255, 0.22);
}

.qty-stepper button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.qty-stepper button:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 2px var(--c-accent-2);
}

.qty-stepper .qty-val {
  flex: 1 1 auto;
  text-align: center;
  font-size: var(--fs-base);
  font-weight: 800;
  color: #fff;
  font-variant-numeric: tabular-nums;
}

.qty-stepper-sm {
  width: auto;
  height: 32px;
  border-radius: var(--r-sm);
  border-color: var(--glass-border-strong);
  background: rgba(255, 255, 255, 0.07);
}

.qty-stepper-sm button {
  width: 30px;
}

.qty-stepper-sm .qty-val {
  min-width: 24px;
  font-size: var(--fs-md);
}

.product-card.is-just-added .qty-stepper {
  animation: qty-pop 340ms ease;
}

@keyframes qty-pop {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.05);
    box-shadow: 0 0 0 4px rgba(91, 124, 255, 0.28);
  }
  100% {
    transform: scale(1);
  }
}

/* ---------- Squelettes de chargement ---------- */
.product-skeleton {
  pointer-events: none;
}

.sk {
  border-radius: var(--r-sm);
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.06) 25%,
    rgba(255, 255, 255, 0.13) 50%,
    rgba(255, 255, 255, 0.06) 75%
  );
  background-size: 200% 100%;
  animation: sk-shimmer 1.3s linear infinite;
}

@keyframes sk-shimmer {
  from {
    background-position: 200% 0;
  }
  to {
    background-position: -200% 0;
  }
}

.sk-cover {
  height: 112px;
  border-radius: 0;
}

.sk-body {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px;
}

.sk-line {
  height: 12px;
}

.sk-line.w-70 {
  width: 72%;
}

.sk-line.w-45 {
  width: 45%;
}

.sk-line.tall {
  height: 18px;
  width: 55%;
}

.sk-btn {
  height: 40px;
  border-radius: var(--r-md);
  margin-top: 8px;
}

/* ---------- États vide / erreur ---------- */
.shop-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  padding: 46px 20px;
  border-radius: var(--r-xl);
  border: 1px dashed var(--glass-border-strong);
  background: rgba(255, 255, 255, 0.04);
}

.shop-state-icon {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--c-accent-soft);
  color: var(--c-accent-2);
  margin-bottom: 4px;
}

.shop-state-icon.is-danger {
  background: var(--c-danger-light);
  color: var(--c-danger-strong);
}

.shop-state strong {
  font-size: var(--fs-lg);
  color: var(--c-heading);
}

.shop-state p {
  margin: 0 0 6px;
  font-size: var(--fs-md);
  color: var(--c-text-muted);
  max-width: 380px;
  line-height: 1.5;
}

/* ---------- Panier (colonne collante sur ordinateur) ---------- */
.cart-aside {
  position: sticky;
  top: 0;
  min-width: 0;
}

.cart-card {
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - var(--shop-header-h, 64px) - 44px);
  border-radius: var(--r-xl);
  border: 1px solid var(--glass-border-strong);
  background: linear-gradient(175deg, rgba(36, 48, 128, 0.78) 0%, rgba(15, 22, 72, 0.92) 100%);
  box-shadow: var(--shadow-lg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  overflow: hidden;
}

.cart-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  flex-shrink: 0;
}

.cart-head-title {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.cart-head-icon {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--c-accent-soft);
  color: var(--c-accent-2);
  flex-shrink: 0;
}

.cart-head h2 {
  margin: 0;
  font-size: var(--fs-base);
  font-weight: 800;
  color: var(--c-heading);
  white-space: nowrap;
}

.cart-count {
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: var(--r-pill);
  background: var(--c-accent);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.cart-head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.cart-clear {
  border: 0;
  background: transparent;
  color: var(--c-text-muted);
  font-family: inherit;
  font-size: var(--fs-xs);
  font-weight: 600;
  padding: 6px 8px;
  border-radius: var(--r-sm);
  cursor: pointer;
  transition: background var(--t-fast), color var(--t-fast);
}

.cart-clear:hover {
  color: var(--c-danger-strong);
  background: var(--c-danger-light);
}

.cart-clear.is-armed {
  color: var(--c-danger-strong);
  background: var(--c-danger-light);
  font-weight: 700;
}

.cart-close {
  display: none;
  width: 34px;
  height: 34px;
  padding: 0;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--glass-border);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.07);
  color: var(--c-text);
  cursor: pointer;
}

.cart-close:hover {
  background: var(--glass-hover);
}

.cart-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  padding: 34px 20px;
  flex: 1 1 auto;
  justify-content: center;
}

.cart-empty-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.07);
  border: 1px dashed var(--glass-border-strong);
  color: var(--c-text-muted);
  margin-bottom: 4px;
}

.cart-empty strong {
  font-size: var(--fs-base);
  color: var(--c-heading);
}

.cart-empty p {
  margin: 0;
  font-size: var(--fs-sm);
  line-height: 1.5;
  color: var(--c-text-muted);
  max-width: 220px;
}

.cart-empty-discover {
  margin-top: 10px;
  display: none;
}

.cart-lines {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 10px 4px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cart-line {
  padding: 10px 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cart-line:last-child {
  border-bottom: 0;
}

.cart-line-main {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.cart-line-main strong {
  font-size: var(--fs-md);
  font-weight: 700;
  color: var(--c-text);
  line-height: 1.3;
  min-width: 0;
  overflow-wrap: anywhere;
}

.cart-line-main small {
  flex-shrink: 0;
  font-size: 10px;
  color: var(--c-text-muted);
  white-space: nowrap;
}

.cart-line-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cart-line-total {
  margin-left: auto;
  font-size: var(--fs-md);
  font-weight: 800;
  color: var(--c-heading);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.cart-line-remove {
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--c-text-soft);
  cursor: pointer;
  transition: background var(--t-fast), color var(--t-fast);
}

.cart-line-remove:hover {
  background: var(--c-danger-light);
  color: var(--c-danger-strong);
}

.cart-line-max {
  font-size: 10px;
  font-weight: 600;
  color: var(--c-warning-strong);
}

.cart-extra {
  flex-shrink: 0;
  padding: 8px 14px 2px;
}

.cart-notes {
  margin: 0;
}

.cart-notes label {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 5px;
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--c-text-muted);
}

.cart-notes label span {
  font-weight: 500;
  color: var(--c-text-soft);
}

.cart-notes textarea {
  width: 100%;
  min-height: 42px;
  max-height: 96px;
  resize: vertical;
  padding: 8px 10px;
  border-radius: var(--r-sm);
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.06);
  color: var(--c-text);
  font-family: inherit;
  font-size: var(--fs-sm);
  line-height: 1.45;
}

.cart-notes input {
  width: 100%;
  height: 38px;
  padding: 8px 10px;
  border-radius: var(--r-sm);
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.06);
  color: var(--c-text);
  font-family: inherit;
  font-size: var(--fs-sm);
  line-height: 1.4;
}

.cart-notes input::placeholder {
  color: var(--c-text-soft);
}

.cart-notes input:focus {
  outline: none;
  border-color: rgba(143, 166, 255, 0.65);
  box-shadow: var(--ring);
}

.cart-delivery {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.cart-delivery-label {
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--c-text-muted);
}

.cart-delivery-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.cart-delivery-option {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 8px 9px;
  border-radius: var(--r-sm);
  border: 1px solid var(--glass-border);
  background: rgba(255, 255, 255, 0.045);
  color: var(--c-text-muted);
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: border-color var(--t-fast), background var(--t-fast), color var(--t-fast);
}

.cart-delivery-option :deep(.app-icon) {
  flex-shrink: 0;
  margin-top: 2px;
}

.cart-delivery-option span {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.cart-delivery-option strong {
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.25;
  color: var(--c-text);
}

.cart-delivery-option small {
  font-size: 10px;
  line-height: 1.3;
  color: var(--c-text-soft);
}

.cart-delivery-option.is-active {
  border-color: rgba(143, 166, 255, 0.7);
  background: rgba(91, 124, 255, 0.18);
  color: var(--c-accent-2);
  box-shadow: 0 0 0 1px rgba(143, 166, 255, 0.3);
}

.cart-delivery-option.is-active strong {
  color: var(--c-heading);
}

.cart-delivery-option:focus-visible {
  outline: 2px solid var(--c-accent-2);
  outline-offset: 2px;
}

.cart-delivery-fields {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 2px;
}

.cart-notes textarea::placeholder {
  color: var(--c-text-soft);
}

.cart-notes textarea:focus {
  outline: none;
  border-color: rgba(143, 166, 255, 0.65);
  box-shadow: var(--ring);
}

.cart-checkout {
  flex-shrink: 0;
  margin-top: 8px;
  padding: 10px 14px 14px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cart-summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: var(--fs-sm);
  color: var(--c-text-muted);
}

.cart-summary-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.cart-total-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  padding-top: 6px;
  margin-top: 2px;
  border-top: 1px dashed rgba(255, 255, 255, 0.14);
}

.cart-total-row span {
  font-size: var(--fs-md);
  font-weight: 700;
  color: var(--c-text);
}

.cart-total-row strong {
  font-size: 21px;
  font-weight: 800;
  letter-spacing: -0.3px;
  color: var(--c-success-strong);
  font-variant-numeric: tabular-nums;
}

.cart-hint {
  margin: 0;
  display: flex;
  align-items: flex-start;
  gap: 5px;
  font-size: 10.5px;
  line-height: 1.45;
  color: var(--c-text-soft);
}

.cart-hint :deep(.app-icon) {
  flex-shrink: 0;
  margin-top: 1px;
  color: var(--c-success);
}

.cart-error {
  margin: 0;
  padding: 8px 10px;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  border-radius: var(--r-sm);
  font-size: var(--fs-xs);
  line-height: 1.45;
}

.cart-error :deep(.app-icon) {
  flex-shrink: 0;
  margin-top: 1px;
}

.cart-submit {
  width: 100%;
  height: 46px;
  justify-content: center;
  font-size: var(--fs-base);
  font-weight: 800;
  border-radius: var(--r-md);
}

/* Éléments réservés au mobile */
.cart-backdrop,
.cart-bar {
  display: none;
}

/* ---------- Mobile / tablette : tiroir panier + barre de total ---------- */
@media (max-width: 1099px) {
  .shop-store {
    display: block;
    max-width: none;
    padding-bottom: 86px;
  }

  .cart-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 110;
    background: var(--c-overlay);
    backdrop-filter: blur(5px);
    -webkit-backdrop-filter: blur(5px);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--t-base);
  }

  .cart-backdrop.show {
    opacity: 1;
    pointer-events: auto;
  }

  .cart-aside {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    left: auto;
    width: min(420px, 100vw);
    z-index: 111;
    transform: translateX(104%);
    visibility: hidden;
    transition: transform var(--t-base), visibility var(--t-base);
  }

  .cart-aside.is-open {
    transform: translateX(0);
    visibility: visible;
    box-shadow: -24px 0 70px rgba(4, 8, 40, 0.55);
  }

  .cart-card {
    height: 100dvh;
    max-height: none;
    border-radius: 0;
    border-top: 0;
    border-right: 0;
    border-bottom: 0;
    border-left: 1px solid var(--glass-border-strong);
  }

  .cart-head {
    padding-top: calc(14px + env(safe-area-inset-top, 0px));
  }

  .cart-checkout {
    padding-bottom: calc(14px + env(safe-area-inset-bottom, 0px));
  }

  .cart-close {
    display: inline-flex;
  }

  .cart-empty-discover {
    display: inline-flex;
  }

  .cart-bar {
    display: flex;
    position: fixed;
    left: 12px;
    right: 12px;
    bottom: calc(var(--shop-nav-h, 0px) + env(safe-area-inset-bottom, 0px) + 10px);
    z-index: 95;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 9px 10px 9px 14px;
    border-radius: var(--r-lg);
    border: 1px solid var(--glass-border-strong);
    background: rgba(18, 26, 86, 0.94);
    backdrop-filter: blur(var(--glass-blur));
    -webkit-backdrop-filter: blur(var(--glass-blur));
    box-shadow: var(--shadow-lg);
  }

  .cart-bar-info {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }

  .cart-bar-count {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-weight: 600;
    color: var(--c-text-muted);
    white-space: nowrap;
  }

  .cart-bar-info strong {
    font-size: 16px;
    font-weight: 800;
    color: var(--c-heading);
    line-height: 1.15;
    white-space: nowrap;
  }

  .cart-bar-btn {
    flex-shrink: 0;
    height: 42px;
    padding: 0 14px;
    border-radius: var(--r-md);
    font-weight: 700;
    font-size: var(--fs-md);
  }
}

@media (max-width: 640px) {
  .shop-catalog {
    gap: 12px;
  }

  .shop-hero {
    padding: 16px;
    border-radius: var(--r-lg);
    gap: 12px;
  }

  .shop-hero h1 {
    font-size: 22px;
  }

  .shop-hero p {
    font-size: var(--fs-sm);
    margin-top: 6px;
  }

  .shop-hero-stats {
    display: none;
  }

  .shop-search,
  .shop-sort select {
    height: 44px;
  }

  .shop-sort {
    width: 100%;
  }

  .shop-sort select {
    width: 100%;
  }

  .product-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .product-cover {
    height: 96px;
  }

  .product-initials {
    font-size: 32px;
  }

  .product-body {
    padding: 9px 10px 8px;
    gap: 4px;
  }

  .product-name {
    font-size: var(--fs-sm);
    min-height: 2.7em;
  }

  .product-price {
    font-size: 15px;
  }

  .product-action {
    padding: 2px 10px 10px;
  }

  .product-out {
    font-size: var(--fs-xs);
  }

  .sk-cover {
    height: 96px;
  }

  .shop-state {
    padding: 34px 16px;
  }
}

@media (max-width: 380px) {
  .product-initials {
    font-size: 27px;
  }

  .cart-bar-btn {
    padding: 0 11px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .product-card,
  .product-add,
  .shop-chip,
  .cart-backdrop,
  .cart-aside {
    transition: none;
  }

  .product-card.is-just-added .qty-stepper,
  .product-in-cart-badge,
  .sk {
    animation: none;
  }
}
</style>
