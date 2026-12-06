<template>
  <div>
    <div style="position:relative;margin-bottom:20px;">
      <input v-model="query" @input="search" type="text" placeholder="Chercher dans toute l'entreprise : client, commande, produit, livraison, achat..." style="width:100%;padding:14px 16px;font-size:15px;border:2px solid var(--bleu);border-radius:10px;font-family:inherit;" autofocus>
      <span style="position:absolute;right:14px;top:50%;transform:translateY(-50%);font-size:12px;color:var(--texte-sec);">{{ resultCount }}</span>
    </div>

    <div v-if="!query || query.length < 2" style="text-align:center;color:var(--texte-sec);padding:40px;font-size:14px;">
      Tapez au moins 2 caractères pour lancer la recherche.
    </div>

    <div v-else>
      <!-- Commandes -->
      <div v-if="results.commandes.length" class="panel" style="margin-bottom:16px;">
        <div class="panel-head"><h3><AppIcon name="cart" :size="16" /> Commandes ({{ results.commandes.length }})</h3></div>
        <div style="padding:0;">
          <table><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Montant</th><th>Statut</th></tr></thead>
          <tbody>
            <tr v-for="c in results.commandes.slice(0, 8)" :key="c.id">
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
            <tr v-for="c in results.clients.slice(0, 8)" :key="c.id">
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
            <tr v-for="p in results.produits.slice(0, 8)" :key="p.id">
              <td><strong>{{ p.nom }}</strong></td>
              <td>{{ p.ref || '—' }}</td>
              <td><span class="badge badge-bleu">{{ p.categorie }}</span></td>
              <td>{{ formatMoney(p.prixVente) }} FCFA</td>
              <td :style="{ color: p.stock <= p.seuilAlerte ? 'var(--rouge)' : 'var(--vert)' }">{{ p.stock }}</td>
            </tr>
          </tbody></table>
        </div>
      </div>

      <!-- Aucun résultat -->
      <div v-if="!hasResults" style="text-align:center;padding:60px;color:var(--texte-sec);">
        <div style="font-size:40px;margin-bottom:12px;"><AppIcon name="search" :size="16" /></div>
        <strong>Aucun résultat pour "{{ query }}"</strong>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import api from '../../services/api';

const route = useRoute();
const query = ref('');
const results = reactive({ commandes: [], clients: [], produits: [], achats: [] });
const loading = ref(false);

const hasResults = computed(() => results.commandes.length || results.clients.length || results.produits.length || results.achats.length);
const resultCount = computed(() => {
  const total = results.commandes.length + results.clients.length + results.produits.length + results.achats.length;
  return total > 0 ? `${total} résultat(s)` : '';
});

let searchTimeout = null;
function search() {
  clearTimeout(searchTimeout);
  if (!query.value || query.value.length < 2) {
    results.commandes = []; results.clients = []; results.produits = []; results.achats = [];
    return;
  }
  searchTimeout = setTimeout(async () => {
    loading.value = true;
    const q = query.value.toLowerCase();
    try {
      const [cmds, clts, prods, achs] = await Promise.all([
        api.get('/commandes?limit=100'),
        api.get('/clients?limit=100'),
        api.get('/produits?limit=200'),
        api.get('/achats?limit=100'),
      ]);
      results.commandes = (cmds.data.data || []).filter(c => (c.num || '').toLowerCase().includes(q) || (c.clientNom || '').toLowerCase().includes(q));
      results.clients = (clts.data.data || []).filter(c => (c.nom || '').toLowerCase().includes(q) || (c.type || '').toLowerCase().includes(q) || (c.quartier || '').toLowerCase().includes(q) || (c.tel || '').toLowerCase().includes(q));
      results.produits = (prods.data.data || []).filter(p => (p.nom || '').toLowerCase().includes(q) || (p.ref || '').toLowerCase().includes(q) || (p.categorie || '').toLowerCase().includes(q));
      results.achats = (achs.data.data || []).filter(a => (a.fournisseur?.nom || '').toLowerCase().includes(q));
    } catch (err) { console.error(err); }
    finally { loading.value = false; }
  }, 300);
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
function statutBadge(s) {
  const map = { 'BROUILLON': 'badge-gris', 'EN_ATTENTE_VALIDATION': 'badge-or', 'VALIDEE': 'badge-bleu', 'EN_PREPARATION': 'badge-or', 'PRETE': 'badge-bleu', 'EXPEDIEE': 'badge-bleu', 'LIVREE': 'badge-vert', 'ANNULEE': 'badge-rouge' };
  return map[s] || 'badge-gris';
}

// Recherche pré-remplie depuis la barre globale de la topbar
onMounted(() => {
  const initial = typeof route.query.q === 'string' ? route.query.q : '';
  if (initial) {
    query.value = initial;
    search();
  }
});
</script>
