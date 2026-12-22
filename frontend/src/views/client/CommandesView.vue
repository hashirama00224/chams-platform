<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher..." v-model="search">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterCommandes" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button class="btn btn-nouveau" @click="$router.push('/commandes/nouvelle')"><AppIcon name="plus" :size="15" /> Nouvelle commande</button>
      </div>
    </div>
    <div class="panel">
      <table v-mobile-cards="['Montant', 'Statut']">
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'num' }" @click="toggleSort('num')">N° <AppIcon v-if="sortKey === 'num'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'total' }" @click="toggleSort('total')">Montant <AppIcon v-if="sortKey === 'total'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'statut' }" @click="toggleSort('statut')">Statut <AppIcon v-if="sortKey === 'statut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'paiementStatut' }" @click="toggleSort('paiementStatut')">Paiement <AppIcon v-if="sortKey === 'paiementStatut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in pagedCommandes" :key="c.id">
            <td><strong>{{ c.num }}</strong></td>
            <td>{{ formatDate(c.date) }}</td>
            <td>{{ formatMoney(c.total) }} FCFA</td>
            <td><span class="badge" :class="statutBadge(c.statut)">{{ statutLabel(c.statut) }}</span></td>
            <td><span class="badge" :class="paiementBadge(c.paiementStatut)">{{ paiementLabel(c.paiementStatut) }}</span></td>
          </tr>
          <tr v-if="!sortedCommandes.length">
            <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:24px;">
              Aucune commande pour le moment. Cliquez sur « Nouvelle commande » pour commencer.
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!loading" class="panel-foot">
        <BasePagination v-if="totalCommandes > 0" :page="page" :total="totalCommandes" :totalPages="totalPages" @update:page="page = $event" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useAuthStore } from '../../stores/auth';
import { useRouter } from 'vue-router';
import api from '../../services/api';
import BasePagination from '../../components/common/BasePagination.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';

const auth = useAuthStore();
const router = useRouter();
const commandes = ref([]);
const loading = ref(true);
const search = ref('');
const page = ref(1);
const perPage = ref(10);

const filteredCommandes = computed(() => {
  if (!search.value) return commandes.value;
  const q = search.value.toLowerCase();
  return commandes.value.filter(c => (c.num || '').toLowerCase().includes(q) || (c.clientNom || '').toLowerCase().includes(q));
});

const commandesColumns = {
  num: (c) => c.num,
  date: (c) => c.date,
  total: (c) => c.total,
  statut: (c) => c.statut,
  paiementStatut: (c) => c.paiementStatut,
};
const { sortKey, sortDir, toggleSort, sorted: sortedCommandes } = useTableSort(filteredCommandes, commandesColumns);

const pagedCommandes = computed(() => sortedCommandes.value.slice((page.value - 1) * perPage.value, page.value * perPage.value));
const totalCommandes = computed(() => sortedCommandes.value.length);
const totalPages = computed(() => Math.max(1, Math.ceil(totalCommandes.value / perPage.value)));

watch(() => search.value, () => { page.value = 1; });

async function exporterCommandes() {
  exporterLignesCSV('client-commandes', sortedCommandes.value, ['id', 'num', 'date', 'total', 'statut', 'paiementStatut']);
}

onMounted(async () => {
  try {
    const clientId = auth.user?.clientId;
    if (clientId) {
      const { data } = await api.get(`/commandes?clientId=${clientId}`);
      commandes.value = data.data || [];
    }
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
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
function paiementBadge(p) {
  const map = { 'NON_PAYE': 'badge-rouge', 'PARTIEL': 'badge-or', 'PAYE': 'badge-vert', 'PAYE_COMPTANT': 'badge-vert' };
  return map[p] || 'badge-gris';
}
function paiementLabel(p) {
  const map = { 'NON_PAYE': 'Non payé', 'PARTIEL': 'Partiel', 'PAYE': 'Payé', 'PAYE_COMPTANT': 'Payé comptant' };
  return map[p] || p || '—';
}
</script>
