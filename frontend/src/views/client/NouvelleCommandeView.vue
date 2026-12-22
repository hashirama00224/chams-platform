<template>
  <div class="grid-2">
    <!-- Catalogue -->
    <div class="panel">
      <div class="panel-head">
        <h3><AppIcon name="package" :size="16" /> Catalogue produits</h3>
        <span class="badge badge-gris">{{ produits.length }} produit(s)</span>
      </div>
      <div class="panel-body">
        <input class="search-bar" style="width:100%;margin-bottom:12px;" placeholder="Rechercher un produit..." v-model="search">
        <p style="font-size:12px;color:var(--texte-sec);margin:0 0 10px;">
          Les produits en rupture de stock ne peuvent pas être commandés.
        </p>

        <p v-if="loading" class="text-center" style="color:var(--texte-sec);padding:24px;">
          <AppIcon name="clock" :size="15" /> Chargement du catalogue…
        </p>

        <div v-else-if="loadError" class="text-center" style="padding:20px;">
          <p style="color:var(--rouge);margin:0 0 10px;"><AppIcon name="alert-triangle" :size="15" /> {{ loadError }}</p>
          <button type="button" class="btn btn-ghost btn-sm" @click="loadProduits">
            <AppIcon name="refresh" :size="14" /> Réessayer
          </button>
        </div>

        <div v-else style="max-height:500px;overflow-y:auto;">
          <div
            v-for="p in filteredProduits"
            :key="p.id"
            class="catalogue-item"
            :class="{ 'is-rupture': dispo(p) <= 0 }"
          >
            <div style="min-width:0;">
              <strong style="font-size:13px;">{{ p.nom }}</strong>
              <br>
              <small style="color:var(--texte-sec);">{{ p.categorie || 'Autre' }} — </small>
              <small v-if="dispo(p) > 0" style="color:var(--vert);">Stock : {{ dispo(p) }}</small>
              <small v-else style="color:var(--rouge);font-weight:700;">Rupture de stock</small>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <strong style="color:var(--texte);">{{ formatMoney(p.prixVente) }} FCFA</strong>
              <br>
              <button
                v-if="dispo(p) > 0"
                type="button"
                class="btn btn-primary btn-sm"
                style="margin-top:4px;"
                :disabled="qtyInCart(p.id) >= dispo(p)"
                @click="addToCart(p)"
              >
                <AppIcon name="plus" :size="13" />
                {{ qtyInCart(p.id) >= dispo(p) ? 'Maximum atteint' : 'Ajouter' }}
              </button>
              <span v-else class="badge badge-rouge" style="margin-top:4px;">Indisponible</span>
            </div>
          </div>
          <p v-if="!filteredProduits.length" class="text-center" style="color:var(--texte-sec);padding:20px;">
            Aucun produit trouvé.
          </p>
        </div>
      </div>
    </div>

    <!-- Panier -->
    <div class="panel">
      <div class="panel-head">
        <h3><AppIcon name="cart" :size="16" /> Panier ({{ totalArticles }})</h3>
      </div>
      <div class="panel-body">
        <div v-if="cart.length" style="display:flex;flex-direction:column;gap:8px;">
          <div
            v-for="(item, i) in cart"
            :key="item.produitId"
            style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px;border-bottom:1px solid var(--glass-border);"
          >
            <div style="min-width:0;">
              <strong style="font-size:13px;">{{ item.nom }}</strong>
              <div class="gap-8" style="display:flex;align-items:center;margin-top:4px;">
                <button type="button" class="btn btn-ghost btn-sm" aria-label="Diminuer la quantité" @click="decrement(i)">
                  <AppIcon name="minus" :size="14" />
                </button>
                <span style="font-weight:700;min-width:18px;text-align:center;">{{ item.qte }}</span>
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  aria-label="Augmenter la quantité"
                  :disabled="item.qte >= item.max"
                  @click="increment(i)"
                >
                  <AppIcon name="plus" :size="14" />
                </button>
              </div>
              <small style="color:var(--texte-sec);">Stock disponible : {{ item.max }}</small>
              <small v-if="item.qte >= item.max" style="color:var(--or);display:block;">Quantité maximale disponible atteinte.</small>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <strong>{{ formatMoney(item.qte * item.prixUnit) }} FCFA</strong>
              <br>
              <button type="button" class="btn btn-danger btn-sm" style="margin-top:4px;" @click="removeFromCart(i)">Retirer</button>
            </div>
          </div>
          <div style="border-top:2px solid var(--bleu);padding-top:12px;margin-top:8px;">
            <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;">
              <span>Total</span>
              <span style="color:var(--vert);">{{ formatMoney(cartTotal) }} FCFA</span>
            </div>
            <small style="color:var(--texte-sec);">Le montant final (remise éventuelle) est confirmé à la validation.</small>
          </div>
          <div class="form-group" style="margin-top:8px;">
            <label>Notes</label>
            <textarea v-model="notes" placeholder="Observations..." style="min-height:50px;"></textarea>
          </div>
          <div v-if="orderError" class="alert alert-rouge">
            <AppIcon name="alert-triangle" :size="16" /> {{ orderError }}
          </div>
          <button type="button" class="btn btn-primary" style="width:100%;justify-content:center;" @click="submitOrder" :disabled="submitting || !cart.length">
            <AppIcon :name="submitting ? 'clock' : 'check-circle'" :size="15" />
            {{ submitting ? 'Envoi…' : 'Valider la commande' }}
          </button>
        </div>
        <p v-else class="text-center" style="color:var(--texte-sec);padding:40px;">
          Votre panier est vide. Cliquez sur « Ajouter » pour sélectionner un produit.
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api from '../../services/api';
import { useToast } from '../../composables/useToast';

const router = useRouter();
const { toast } = useToast();
const produits = ref([]);
const loading = ref(true);
const loadError = ref('');
const search = ref('');
const cart = ref([]);
const notes = ref('');
const submitting = ref(false);
const orderError = ref('');

async function loadProduits() {
  loading.value = true;
  loadError.value = '';
  try {
    const { data } = await api.get('/produits?limit=500');
    produits.value = Array.isArray(data.data) ? data.data : [];
  } catch (err) {
    console.error(err);
    loadError.value = err.response?.data?.message || 'Impossible de charger le catalogue.';
  } finally {
    loading.value = false;
  }
}

onMounted(loadProduits);

function dispo(p) {
  return Math.max(0, Number(p?.stock || 0) - Number(p?.stockReserve || 0));
}

function qtyInCart(produitId) {
  return cart.value.find((i) => i.produitId === produitId)?.qte || 0;
}

const filteredProduits = computed(() => {
  const q = search.value.trim().toLowerCase();
  const liste = q
    ? produits.value.filter(
        (p) => (p.nom || '').toLowerCase().includes(q) || (p.categorie || '').toLowerCase().includes(q),
      )
    : produits.value;
  // Produits disponibles d'abord, puis par nom
  return [...liste].sort((a, b) => {
    const da = dispo(a) > 0 ? 0 : 1;
    const db = dispo(b) > 0 ? 0 : 1;
    if (da !== db) return da - db;
    return String(a.nom || '').localeCompare(String(b.nom || ''), 'fr', { sensitivity: 'base' });
  });
});

const cartTotal = computed(() => cart.value.reduce((s, i) => s + i.qte * i.prixUnit, 0));
const totalArticles = computed(() => cart.value.reduce((s, i) => s + i.qte, 0));

function addToCart(p) {
  orderError.value = '';
  const stock = dispo(p);
  if (stock <= 0) {
    toast({ type: 'warning', message: `${p.nom} est en rupture de stock et ne peut pas être commandé.` });
    return;
  }
  const existing = cart.value.find((i) => i.produitId === p.id);
  if (existing) {
    if (existing.qte >= stock) {
      toast({ type: 'warning', message: `Stock maximum atteint pour ${p.nom} (${stock} disponible(s)).` });
      return;
    }
    existing.qte++;
    existing.max = stock;
  } else {
    cart.value.push({
      produitId: p.id,
      nom: p.nom,
      prixUnit: Number(p.prixVente) || 0,
      qte: 1,
      max: stock,
    });
  }
}

function increment(i) {
  const item = cart.value[i];
  if (!item) return;
  const produit = produits.value.find((p) => p.id === item.produitId);
  const stock = produit ? dispo(produit) : item.max;
  item.max = Math.max(0, stock);
  if (item.qte >= item.max) {
    toast({ type: 'warning', message: `Stock maximum atteint pour ${item.nom} (${item.max} disponible(s)).` });
    return;
  }
  item.qte++;
}

function decrement(i) {
  if (cart.value[i].qte > 1) cart.value[i].qte--;
  else cart.value.splice(i, 1);
}

function removeFromCart(i) {
  cart.value.splice(i, 1);
}

function messageErreur(err) {
  const msg = err.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(' · ');
  return msg || err.message || 'Erreur inconnue.';
}

async function submitOrder() {
  if (!cart.value.length || submitting.value) return;
  orderError.value = '';

  // Vérifier une dernière fois les stocks disponibles côté catalogue
  for (const item of cart.value) {
    const produit = produits.value.find((p) => p.id === item.produitId);
    if (!produit) {
      orderError.value = `${item.nom} n'est plus disponible dans le catalogue.`;
      return;
    }
    const stock = dispo(produit);
    if (stock <= 0) {
      orderError.value = `${item.nom} est en rupture de stock. Retirez-le de votre panier.`;
      return;
    }
    if (item.qte > stock) {
      orderError.value = `Il ne reste que ${stock} unité(s) de ${item.nom}. Ajustez la quantité.`;
      return;
    }
  }

  submitting.value = true;
  try {
    // Le serveur calcule le client (JWT), les prix, la remise, le total et le statut.
    await api.post('/commandes', {
      lignes: cart.value.map((i) => ({ produitId: i.produitId, qte: i.qte })),
      notes: notes.value,
    });
    toast({ type: 'success', message: 'Commande envoyée ! Elle est en attente de validation.' });
    cart.value = [];
    notes.value = '';
    orderError.value = '';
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
</script>

<style scoped>
.catalogue-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 9px 8px;
  border-bottom: 1px solid var(--glass-border);
  cursor: pointer;
  border-radius: var(--r-sm, 8px);
  transition: background 0.15s ease;
}
.catalogue-item:hover {
  background: rgba(255, 255, 255, 0.05);
}
.catalogue-item.is-rupture {
  opacity: 0.62;
  cursor: default;
}
.catalogue-item.is-rupture:hover {
  background: transparent;
}
</style>
