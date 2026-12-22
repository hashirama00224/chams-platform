<template>
  <div>
    <div class="kpi-grid">
      <div class="kpi bleu">
        <div class="kpi-label">Total achats</div>
        <div class="kpi-val">{{ formatMoney(data.totalAchats) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="wallet" :size="30" /></div>
      </div>
      <div class="kpi rouge">
        <div class="kpi-label">Créances (à payer)</div>
        <div class="kpi-val">{{ formatMoney(data.creances) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="credit-card" :size="30" /></div>
      </div>
      <div class="kpi vert">
        <div class="kpi-label">Commandes</div>
        <div class="kpi-val">{{ data.nbCommandes }}</div>
        <div class="kpi-sub">{{ data.nbCommandesLivrees }} livrées</div>
        <div class="kpi-icon"><AppIcon name="cart" :size="30" /></div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Historique des commandes</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'num' }" @click="toggleSort('num')">N° <AppIcon v-if="sortKey === 'num'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'total' }" @click="toggleSort('total')">Montant <AppIcon v-if="sortKey === 'total'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th>Payé</th>
              <th>Reste</th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'paiementStatut' }" @click="toggleSort('paiementStatut')">Statut <AppIcon v-if="sortKey === 'paiementStatut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in sortedCommandes" :key="c.id">
              <td><strong>{{ c.num }}</strong></td>
              <td>{{ formatDate(c.date) }}</td>
              <td>{{ formatMoney(c.total) }} FCFA</td>
              <td style="color:var(--vert);">{{ formatMoney(c.montantPaye) }} FCFA</td>
              <td style="color:var(--rouge);font-weight:700;">{{ formatMoney(c.total - c.montantPaye) }} FCFA</td>
              <td><span class="badge" :class="paiementBadge(c.paiementStatut)">{{ paiementLabel(c.paiementStatut) }}</span></td>
            </tr>
            <tr v-if="loading">
              <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement...</td>
            </tr>
            <tr v-else-if="!sortedCommandes?.length">
              <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune commande</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useAuthStore } from '../../stores/auth';
import api from '../../services/api';
import { useTableSort } from '../../composables/useTableSort';

const auth = useAuthStore();
const data = ref({ totalAchats: 0, creances: 0, nbCommandes: 0, nbCommandesLivrees: 0, dernieresCommandes: [] });
const loading = ref(true);

const commandesColumns = {
  num: (c) => c.num,
  date: (c) => c.date,
  total: (c) => c.total,
  paiementStatut: (c) => c.paiementStatut,
};
const { sortKey, sortDir, toggleSort, sorted: sortedCommandes } = useTableSort(computed(() => data.value.dernieresCommandes || []), commandesColumns);

onMounted(async () => {
  try {
    const clientId = auth.user?.clientId;
    if (clientId) {
      const { data: d } = await api.get(`/clients/${clientId}/dashboard`);
      data.value = d;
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
function paiementBadge(p) {
  const map = { 'NON_PAYE': 'badge-rouge', 'PARTIEL': 'badge-or', 'PAYE': 'badge-vert', 'PAYE_COMPTANT': 'badge-vert' };
  return map[p] || 'badge-gris';
}
function paiementLabel(p) {
  const map = { 'NON_PAYE': 'Non payé', 'PARTIEL': 'Partiel', 'PAYE': 'Payé', 'PAYE_COMPTANT': 'Payé comptant' };
  return map[p] || p || '—';
}
</script>
