<template>
  <div>
    <div style="position:relative;margin-bottom:20px;">
      <input
        v-model="query"
        type="search"
        placeholder="Chercher dans toute l'entreprise : client, commande, produit, achat…"
        aria-label="Recherche globale dans l'entreprise"
        style="width:100%;padding:14px 90px 14px 16px;font-size:15px;border:2px solid var(--bleu);border-radius:10px;font-family:inherit;"
        autofocus
      />
      <span style="position:absolute;right:14px;top:50%;transform:translateY(-50%);font-size:12px;color:var(--texte-sec);">
        {{ resultCount }}
      </span>
    </div>

    <div v-if="terme.length < 2" style="text-align:center;color:var(--texte-sec);padding:40px;font-size:14px;">
      <AppIcon name="search" :size="22" />
      <p style="margin:8px 0 0;">Tapez au moins 2 caractères pour lancer la recherche.</p>
    </div>

    <div v-else-if="loading" style="text-align:center;color:var(--texte-sec);padding:40px;font-size:14px;">
      <AppIcon name="clock" :size="18" /> Recherche en cours…
    </div>

    <div v-else-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="lancer(terme)">Réessayer</button>
    </div>

    <div v-else>
      <!-- Commandes -->
      <div v-if="results.commandes.length" class="panel" style="margin-bottom:16px;">
        <div class="panel-head"><h3><AppIcon name="cart" :size="16" /> Commandes ({{ results.commandes.length }})</h3></div>
        <div style="padding:0;">
          <table><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Montant</th><th>Statut</th></tr></thead>
          <tbody>
            <tr v-for="c in results.commandes" :key="c.id">
              <td><strong>{{ c.num }}</strong></td>
              <td>{{ formatDate(c.date) }}</td>
              <td>{{ c.clientNom }}</td>
              <td>{{ formatMoney(c.total) }} FCFA</td>
              <td><span class="badge" :class="statutBadge(c.statut)">{{ c.statut }}</span></td>
            </tr>
          </tbody></table>
        </div>
      </div>

      <!-- Clients -->
      <div v-if="results.clients.length" class="panel" style="margin-bottom:16px;">
        <div class="panel-head"><h3><AppIcon name="store" :size="16" /> Points de vente ({{ results.clients.length }})</h3></div>
        <div style="padding:0;">
          <table><thead><tr><th>Nom</th><th>Type</th><th>Quartier</th><th>Contact</th><th>CA</th></tr></thead>
          <tbody>
            <tr v-for="c in results.clients" :key="c.id">
              <td><strong>{{ c.nom }}</strong></td>
              <td><span class="badge badge-bleu">{{ c.type }}</span></td>
              <td>{{ c.quartier || '—' }}</td>
              <td>{{ c.tel || '—' }}</td>
              <td>{{ formatMoney(c.caTotal) }} FCFA</td>
            </tr>
          </tbody></table>
        </div>
      </div>

      <!-- Produits -->
      <div v-if="results.produits.length" class="panel" style="margin-bottom:16px;">
        <div class="panel-head"><h3><AppIcon name="package" :size="16" /> Produits ({{ results.produits.length }})</h3></div>
        <div style="padding:0;">
          <table><thead><tr><th>Produit</th><th>Réf.</th><th>Catégorie</th><th>Prix vente</th><th>Stock</th></tr></thead>
          <tbody>
            <tr v-for="p in results.produits" :key="p.id">
              <td><strong>{{ p.nom }}</strong></td>
              <td>{{ p.ref || '—' }}</td>
              <td><span class="badge badge-bleu">{{ p.categorie }}</span></td>
              <td>{{ formatMoney(p.prixVente) }} FCFA</td>
              <td :style="{ color: p.stock <= p.seuilAlerte ? 'var(--rouge)' : 'var(--vert)' }">{{ p.stock }}</td>
            </tr>
          </tbody></table>
        </div>
      </div>

      <!-- Achats -->
      <div v-if="results.achats.length" class="panel" style="margin-bottom:16px;">
        <div class="panel-head"><h3><AppIcon name="clipboard" :size="16" /> Achats ({{ results.achats.length }})</h3></div>
        <div style="padding:0;">
          <table><thead><tr><th>Date</th><th>Fournisseur</th><th>Produits</th><th>Montant</th><th>Paiement</th></tr></thead>
          <tbody>
            <tr v-for="a in results.achats" :key="a.id">
              <td>{{ formatDate(a.date) }}</td>
              <td><strong>{{ a.fournisseur?.nom || '—' }}</strong></td>
              <td style="font-size:12px;color:var(--texte-sec);">
                {{ (a.lignes || []).map((l) => `${l.produitNom || 'Produit'} x${l.qte}`).join(', ') || '—' }}
              </td>
              <td>{{ formatMoney(a.total) }} FCFA</td>
              <td><span class="badge badge-bleu">{{ a.modePaiement }}</span></td>
            </tr>
          </tbody></table>
        </div>
      </div>

      <!-- Aucun résultat -->
      <div v-if="dejaCherche && !total" style="text-align:center;padding:60px;color:var(--texte-sec);">
        <div style="font-size:40px;margin-bottom:12px;"><AppIcon name="search" :size="32" /></div>
        <strong>Aucun résultat pour « {{ terme }} »</strong>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';

const route = useRoute();
const query = ref('');
const loading = ref(false);
const erreur = ref('');
const dejaCherche = ref(false);
const results = reactive({ commandes: [], clients: [], produits: [], achats: [] });

let searchTimeout = null;
let requeteId = 0;

const terme = computed(() => query.value.trim());
const total = computed(
  () => results.commandes.length + results.clients.length + results.produits.length + results.achats.length,
);
const resultCount = computed(() => {
  if (loading.value) return 'Recherche…';
  if (!dejaCherche.value || terme.value.length < 2) return '';
  return `${total.value} résultat(s)`;
});

function vider() {
  results.commandes = [];
  results.clients = [];
  results.produits = [];
  results.achats = [];
}

function planifier() {
  clearTimeout(searchTimeout);
  erreur.value = '';
  const q = terme.value;
  if (q.length < 2) {
    requeteId += 1;
    loading.value = false;
    dejaCherche.value = false;
    vider();
    return;
  }
  searchTimeout = setTimeout(() => lancer(q), 300);
}

async function lancer(q) {
  clearTimeout(searchTimeout);
  const id = ++requeteId;
  loading.value = true;
  erreur.value = '';
  try {
    const { data } = await api.get('/recherche', { params: { q } });
    if (id !== requeteId) return;
    results.commandes = data?.commandes || [];
    results.clients = data?.clients || [];
    results.produits = data?.produits || [];
    results.achats = data?.achats || [];
    dejaCherche.value = true;
  } catch (err) {
    if (id !== requeteId) return;
    vider();
    dejaCherche.value = true;
    erreur.value = err.response?.data?.message || 'Impossible de lancer la recherche. Réessayez dans un instant.';
  } finally {
    if (id === requeteId) loading.value = false;
  }
}

watch(query, planifier);

watch(
  () => route.query.q,
  (q) => {
    if (typeof q === 'string' && q !== query.value) query.value = q;
  },
);

// Recherche pré-remplie depuis la barre globale de la topbar
onMounted(() => {
  const initial = typeof route.query.q === 'string' ? route.query.q : '';
  if (initial) query.value = initial;
});

onBeforeUnmount(() => {
  clearTimeout(searchTimeout);
  requeteId += 1;
});

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR');
}
function statutBadge(s) {
  const map = { 'BROUILLON': 'badge-gris', 'EN_ATTENTE_VALIDATION': 'badge-or', 'VALIDEE': 'badge-bleu', 'EN_PREPARATION': 'badge-or', 'PRETE': 'badge-bleu', 'EXPEDIEE': 'badge-bleu', 'LIVREE': 'badge-vert', 'ANNULEE': 'badge-rouge' };
  return map[s] || 'badge-gris';
}
</script>
