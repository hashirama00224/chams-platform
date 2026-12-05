<template>
  <div class="grid-2">
    <!-- Catalogue -->
    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="package" :size="16" /> Catalogue produits</h3></div>
      <div class="panel-body">
        <input class="search-bar" style="width:100%;margin-bottom:12px;" placeholder="Rechercher un produit..." v-model="search">
        <div style="max-height:500px;overflow-y:auto;">
          <div v-for="p in filteredProduits" :key="p.id" class="gap-8" style="display:flex;justify-content:space-between;align-items:center;padding:8px;border-bottom:1px solid var(--gris-clair);cursor:pointer;" @click="addToCart(p)">
            <div>
              <strong style="font-size:13px;">{{ p.nom }}</strong>
              <br><small style="color:var(--texte-sec);">{{ p.categorie }} — Stock: {{ p.stock - p.stockReserve }}</small>
            </div>
            <div style="text-align:right;">
              <strong style="color:var(--bleu-fonce);">{{ formatMoney(p.prixVente) }} FCFA</strong>
              <br><button type="button" class="btn btn-primary btn-sm" style="margin-top:4px;" @click.stop="addToCart(p)">+ Ajouter</button>
            </div>
          </div>
          <p v-if="!filteredProduits.length" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucun produit trouvé</p>
        </div>
      </div>
    </div>

    <!-- Panier -->
    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="cart" :size="16" /> Panier ({{ cart.length }})</h3></div>
      <div class="panel-body">
        <div v-if="cart.length" style="display:flex;flex-direction:column;gap:8px;">
          <div v-for="(item, i) in cart" :key="i" style="display:flex;justify-content:space-between;align-items:center;padding:8px;border-bottom:1px solid var(--gris-clair);">
            <div>
              <strong style="font-size:13px;">{{ item.nom }}</strong>
              <div class="gap-8" style="display:flex;align-items:center;margin-top:4px;">
                <button class="btn btn-ghost btn-sm" @click="decrement(i)"><AppIcon name="minus" :size="14" /></button>
                <span style="font-weight:700;">{{ item.qte }}</span>
                <button class="btn btn-ghost btn-sm" @click="increment(i)">+</button>
              </div>
            </div>
            <div style="text-align:right;">
              <strong>{{ formatMoney(item.qte * item.prixUnit) }} FCFA</strong>
              <br><button class="btn btn-danger btn-sm" style="margin-top:4px;" @click="removeFromCart(i)">Retirer</button>
            </div>
          </div>
          <div style="border-top:2px solid var(--bleu);padding-top:12px;margin-top:8px;">
            <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;">
              <span>Total</span>
              <span style="color:var(--bleu-fonce);">{{ formatMoney(cartTotal) }} FCFA</span>
            </div>
          </div>
          <div class="form-group" style="margin-top:8px;">
            <label>Notes</label>
            <textarea v-model="notes" placeholder="Observations..." style="min-height:50px;"></textarea>
          </div>
          <button class="btn btn-primary" style="width:100%;justify-content:center;" @click="submitOrder" :disabled="submitting || !cart.length">
            <AppIcon :name="submitting ? 'clock' : 'check-circle'" :size="15" />
            {{ submitting ? 'Envoi…' : 'Valider la commande' }}
          </button>
        </div>
        <p v-else class="text-center" style="color:var(--texte-sec);padding:40px;">Votre panier est vide. Cliquez sur un produit pour l'ajouter.</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/auth';
import api from '../../services/api';
import { useToast } from '../../composables/useToast';

const auth = useAuthStore();
const router = useRouter();
const { toast } = useToast();
const produits = ref([]);
const search = ref('');
const cart = ref([]);
const notes = ref('');
const submitting = ref(false);

onMounted(async () => {
  try {
    const { data } = await api.get('/produits?limit=200');
    produits.value = data.data || [];
  } catch (err) { console.error(err); }
});

const filteredProduits = computed(() => {
  if (!search.value) return produits.value;
  const q = search.value.toLowerCase();
  return produits.value.filter(p => (p.nom || '').toLowerCase().includes(q) || (p.categorie || '').toLowerCase().includes(q));
});

const cartTotal = computed(() => cart.value.reduce((s, i) => s + i.qte * i.prixUnit, 0));

function addToCart(p) {
  const existing = cart.value.find(i => i.produitId === p.id);
  if (existing) existing.qte++;
  else cart.value.push({ produitId: p.id, nom: p.nom, prixUnit: p.prixVente, qte: 1, prixAchat: p.prixAchat });
}
function increment(i) { cart.value[i].qte++; }
function decrement(i) {
  if (cart.value[i].qte > 1) cart.value[i].qte--;
  else cart.value.splice(i, 1);
}
function removeFromCart(i) { cart.value.splice(i, 1); }

async function submitOrder() {
  if (!cart.value.length) return;
  submitting.value = true;
  try {
    const clientId = auth.user?.clientId;
    const total = cartTotal.value;
    await api.post('/commandes', {
      tenantId: auth.user?.tenantId,
      clientId,
      clientNom: auth.user?.nom,
      date: new Date().toISOString().split('T')[0],
      lignes: cart.value.map(i => ({ produitId: i.produitId, produitNom: i.nom, qte: i.qte, prixUnit: i.prixUnit, prixAchat: i.prixAchat })),
      subtotal: total, remise: 0, total,
      statut: 'EN_ATTENTE_VALIDATION',
      paiementStatut: 'NON_PAYE',
      montantPaye: 0,
      notes: notes.value,
    });
    cart.value = [];
    notes.value = '';
    router.push('/commandes');
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: 'Erreur lors de la commande: ' + (err.response?.data?.message || err.message) });
  } finally { submitting.value = false; }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
</script>
