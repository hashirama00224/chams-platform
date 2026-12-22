<template>
  <div>
    <div v-if="loading" class="text-center py-12" style="color:var(--texte-sec);">Chargement...</div>

    <div v-else-if="dashboard" class="kpi-grid">
      <div class="kpi bleu">
        <div class="kpi-label">Total achats</div>
        <div class="kpi-val">{{ formatMoney(dashboard.totalAchats) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="wallet" :size="30" /></div>
      </div>
      <div class="kpi vert">
        <div class="kpi-label">CA livré</div>
        <div class="kpi-val">{{ formatMoney(dashboard.caLivre) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="trending-up" :size="30" /></div>
      </div>
      <div class="kpi rouge">
        <div class="kpi-label">Créances</div>
        <div class="kpi-val">{{ formatMoney(dashboard.creances) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="credit-card" :size="30" /></div>
      </div>
      <div class="kpi or">
        <div class="kpi-label">Commandes</div>
        <div class="kpi-val">{{ dashboard.nbCommandes }}</div>
        <div class="kpi-sub">{{ dashboard.nbCommandesLivrees }} livrées</div>
        <div class="kpi-icon"><AppIcon name="cart" :size="30" /></div>
      </div>
    </div>

    <div class="grid-2" v-if="dashboard">
      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="star" :size="16" /> Vos produits fréquents</h3></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead>
              <tr>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': topSortKey === 'nom' }" @click="topToggleSort('nom')">Produit <AppIcon v-if="topSortKey === 'nom'" :name="topSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': topSortKey === 'nb' }" @click="topToggleSort('nb')">Nb commandes <AppIcon v-if="topSortKey === 'nb'" :name="topSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': topSortKey === 'qte' }" @click="topToggleSort('qte')">Quantité <AppIcon v-if="topSortKey === 'qte'" :name="topSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in topSortedProduits" :key="p.id">
                <td><strong>{{ p.nom }}</strong></td>
                <td>{{ p.nb }}</td>
                <td>{{ p.qte }}</td>
              </tr>
              <tr v-if="loading">
                <td colspan="3" class="text-center" style="color:var(--texte-sec);padding:20px;">Chargement...</td>
              </tr>
              <tr v-else-if="!topSortedProduits?.length">
                <td colspan="3" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucun achat pour le moment.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="clipboard" :size="16" /> Dernières commandes</h3></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead>
              <tr>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'num' }" @click="cmdToggleSort('num')">N° <AppIcon v-if="cmdSortKey === 'num'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'date' }" @click="cmdToggleSort('date')">Date <AppIcon v-if="cmdSortKey === 'date'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'total' }" @click="cmdToggleSort('total')">Montant <AppIcon v-if="cmdSortKey === 'total'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'statut' }" @click="cmdToggleSort('statut')">Statut <AppIcon v-if="cmdSortKey === 'statut'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in cmdSortedCommandes" :key="c.id">
                <td><strong>{{ c.num }}</strong></td>
                <td>{{ formatDate(c.date) }}</td>
                <td>{{ formatMoney(c.total) }} FCFA</td>
                <td><span class="badge" :class="statutBadge(c.statut)">{{ statutLabel(c.statut) }}</span></td>
              </tr>
              <tr v-if="loading">
                <td colspan="4" class="text-center" style="color:var(--texte-sec);padding:20px;">Chargement...</td>
              </tr>
              <tr v-else-if="!cmdSortedCommandes?.length">
                <td colspan="4" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune commande pour le moment.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useAuthStore } from '../../stores/auth';
import { useRouter } from 'vue-router';
import api from '../../services/api';
import { useTableSort } from '../../composables/useTableSort';

const auth = useAuthStore();
const router = useRouter();
const dashboard = ref(null);
const loading = ref(true);

const topProduitsColumns = {
  nom: (p) => p?.nom,
  nb: (p) => p?.nb,
  qte: (p) => p?.qte,
};
const topSortState = useTableSort(computed(() => dashboard.value?.topProduits || []), topProduitsColumns);
const topSortedProduits = computed(() => topSortState.sorted.value);
const topSortKey = topSortState.sortKey;
const topSortDir = topSortState.sortDir;
const topToggleSort = topSortState.toggleSort;

const commandesColumns = {
  num: (c) => c.num,
  date: (c) => c.date,
  total: (c) => c.total,
  statut: (c) => c.statut,
};
const cmdSortState = useTableSort(computed(() => dashboard.value?.dernieresCommandes || []), commandesColumns);
const cmdSortedCommandes = computed(() => cmdSortState.sorted.value);
const cmdSortKey = cmdSortState.sortKey;
const cmdSortDir = cmdSortState.sortDir;
const cmdToggleSort = cmdSortState.toggleSort;

onMounted(async () => {
  try {
    const clientId = auth.user?.clientId;
    if (clientId) {
      const { data } = await api.get(`/clients/${clientId}/dashboard`);
      dashboard.value = data;
    }
  } catch (err) {
    console.error('Erreur chargement dashboard:', err);
  } finally {
    loading.value = false;
  }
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
function statutLabel(s) {
  const map = {
    'BROUILLON': 'Brouillon',
    'EN_ATTENTE_VALIDATION': 'En attente de validation',
    'VALIDEE': 'Validée',
    'EN_PREPARATION': 'En préparation',
    'PRETE': 'Prête',
    'EXPEDIEE': 'Expédiée',
    'LIVREE': 'Livrée',
    'ANNULEE': 'Annulée',
  };
  return map[s] || s || '—';
}
</script>
