<template>
  <div>
    <div class="kpi-grid">
      <div class="kpi vert">
        <div class="kpi-label">Trésorerie disponible</div>
        <div class="kpi-val">{{ formatMoney(situation.totalDisponible) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="bank" :size="30" /></div>
      </div>
      <div class="kpi rouge">
        <div class="kpi-label">Créances clients</div>
        <div class="kpi-val">{{ formatMoney(situation.creances) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="credit-card" :size="30" /></div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="bank" :size="16" /> Comptes</h3></div>
      <div class="panel-body">
        <div class="stat-row">
          <div v-for="c in comptes" :key="c.id" class="stat-item">
            <div class="val">{{ formatMoney(c.solde) }}</div>
            <div class="lbl">{{ c.nom }} ({{ c.type }})</div>
          </div>
          <div v-if="!comptes.length" class="stat-item">
            <div class="lbl">Aucun compte</div>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="credit-card" :size="16" /> Derniers mouvements</h3><button class="btn btn-ghost btn-sm" @click="exporterMouvements"><AppIcon name="download" :size="14" /> Exporter</button></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'compte' }" @click="toggleSort('compte')">Compte <AppIcon v-if="sortKey === 'compte'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'type' }" @click="toggleSort('type')">Type <AppIcon v-if="sortKey === 'type'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'libelle' }" @click="toggleSort('libelle')">Libellé <AppIcon v-if="sortKey === 'libelle'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'montant' }" @click="toggleSort('montant')">Montant <AppIcon v-if="sortKey === 'montant'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in sortedMouvements" :key="m.id">
              <td>{{ formatDate(m.date) }}</td>
              <td>{{ m.compte?.nom || '—' }}</td>
              <td><span class="badge" :class="m.type === 'ENCAISSEMENT' ? 'badge-vert' : 'badge-rouge'">{{ m.type }}</span></td>
              <td>{{ m.libelle }}</td>
              <td><strong>{{ formatMoney(m.montant) }} FCFA</strong></td>
            </tr>
            <tr v-if="loading">
              <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des mouvements...</td>
            </tr>
            <tr v-else-if="!sortedMouvements.length">
              <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun mouvement</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';

const comptes = ref([]);
const mouvements = ref([]);
const situation = ref({});
const loading = ref(true);

const mouvementsColumns = {
  date: (m) => m?.date,
  compte: (m) => m?.compte?.nom,
  type: (m) => m?.type,
  libelle: (m) => m?.libelle,
  montant: (m) => m?.montant,
};
const { sortKey, sortDir, toggleSort, sorted: sortedMouvements } = useTableSort(mouvements, mouvementsColumns);

async function exporterMouvements() {
  exporterLignesCSV('tresorerie-mouvements', sortedMouvements.value, ['id', 'date', 'compte', 'type', 'libelle', 'montant']);
}

onMounted(async () => {
  loading.value = true;
  try {
    const [c, m, s] = await Promise.all([
      api.get('/tresorerie/comptes'),
      api.get('/tresorerie/mouvements?limit=20'),
      api.get('/tresorerie/situation'),
    ]);
    comptes.value = c.data || [];
    mouvements.value = m.data.data || [];
    situation.value = s.data || {};
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
