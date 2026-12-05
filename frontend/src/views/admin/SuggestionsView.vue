<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-800 mb-6">Suggestions intelligentes</h1>
    <div v-if="loading" class="text-center py-12 text-gray-500">Chargement...</div>
    <div v-else class="space-y-6">
      <!-- Réapprovisionnement -->
      <div class="bg-white rounded-xl shadow p-6">
        <h2 class="text-lg font-semibold text-gray-800 mb-4"><AppIcon name="package" :size="20" /> Suggestions de réapprovisionnement</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-gray-50">
              <tr class="text-left text-gray-500">
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'produit' }" @click="reapproToggleSort('produit')">Produit <AppIcon v-if="reapproSortKey === 'produit'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'stock' }" @click="reapproToggleSort('stock')">Stock dispo <AppIcon v-if="reapproSortKey === 'stock'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'ventesParJour' }" @click="reapproToggleSort('ventesParJour')">Ventes/jour <AppIcon v-if="reapproSortKey === 'ventesParJour'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'joursRestants' }" @click="reapproToggleSort('joursRestants')">Jours restants <AppIcon v-if="reapproSortKey === 'joursRestants'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'qteRecommandee' }" @click="reapproToggleSort('qteRecommandee')">Qté à commander <AppIcon v-if="reapproSortKey === 'qteRecommandee'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'coutEstime' }" @click="reapproToggleSort('coutEstime')">Coût estimé <AppIcon v-if="reapproSortKey === 'coutEstime'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'priorite' }" @click="reapproToggleSort('priorite')">Priorité <AppIcon v-if="reapproSortKey === 'priorite'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in sortedReappro" :key="s.produit.id" class="border-b border-gray-100">
                <td class="px-4 py-3 font-medium">{{ s.produit.nom }}</td>
                <td class="px-4 py-3">{{ s.stockDisponible }}</td>
                <td class="px-4 py-3">{{ s.ventesParJour }}</td>
                <td class="px-4 py-3">{{ s.joursRestants !== null ? s.joursRestants + ' j' : '—' }}</td>
                <td class="px-4 py-3 font-bold text-blue-900">{{ s.qteRecommandee }}</td>
                <td class="px-4 py-3">{{ formatMoney(s.coutEstime) }} FCFA</td>
                <td class="px-4 py-3">
                  <span :class="prioriteClass(s.priorite)" class="px-2 py-1 rounded-full text-xs font-medium">{{ s.priorite }}</span>
                </td>
              </tr>
              <tr v-if="!reappro.length">
                <td colspan="7" class="px-4 py-8 text-center text-gray-400">Aucune suggestion</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Clients à relancer -->
      <div class="bg-white rounded-xl shadow p-6">
        <h2 class="text-lg font-semibold text-gray-800 mb-4"><AppIcon name="phone" :size="20" /> Clients à relancer (commande due)</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-gray-50">
              <tr class="text-left text-gray-500">
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'client' }" @click="cmdToggleSort('client')">Client <AppIcon v-if="cmdSortKey === 'client'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'derniereCommande' }" @click="cmdToggleSort('derniereCommande')">Dernière commande <AppIcon v-if="cmdSortKey === 'derniereCommande'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'joursDepuisDerniere' }" @click="cmdToggleSort('joursDepuisDerniere')">Jours depuis <AppIcon v-if="cmdSortKey === 'joursDepuisDerniere'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'frequenceHabituelle' }" @click="cmdToggleSort('frequenceHabituelle')">Fréquence habituelle <AppIcon v-if="cmdSortKey === 'frequenceHabituelle'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'panierMoyen' }" @click="cmdToggleSort('panierMoyen')">Panier moyen <AppIcon v-if="cmdSortKey === 'panierMoyen'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'priorite' }" @click="cmdToggleSort('priorite')">Priorité <AppIcon v-if="cmdSortKey === 'priorite'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in sortedCommandesClients" :key="s.client.id" class="border-b border-gray-100">
                <td class="px-4 py-3 font-medium">{{ s.client.nom }}</td>
                <td class="px-4 py-3">{{ formatDate(s.derniereCommande) }}</td>
                <td class="px-4 py-3">{{ s.joursDepuisDerniere }} j</td>
                <td class="px-4 py-3">{{ s.frequenceHabituelle }} j</td>
                <td class="px-4 py-3">{{ formatMoney(s.panierMoyen) }} FCFA</td>
                <td class="px-4 py-3">
                  <span :class="prioriteClass(s.priorite)" class="px-2 py-1 rounded-full text-xs font-medium">{{ s.priorite }}</span>
                </td>
              </tr>
              <tr v-if="!commandesClients.length">
                <td colspan="6" class="px-4 py-8 text-center text-gray-400">Aucun client à relancer</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Clients à risque -->
      <div class="bg-white rounded-xl shadow p-6">
        <h2 class="text-lg font-semibold text-gray-800 mb-4"><AppIcon name="alert-triangle" :size="20" /> Clients à risque (baisse d'activité)</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-gray-50">
              <tr class="text-left text-gray-500">
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'client' }" @click="risqueToggleSort('client')">Client <AppIcon v-if="risqueSortKey === 'client'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'caRecent' }" @click="risqueToggleSort('caRecent')">CA 30 derniers j <AppIcon v-if="risqueSortKey === 'caRecent'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'caPrecedent' }" @click="risqueToggleSort('caPrecedent')">CA 30-60 j <AppIcon v-if="risqueSortKey === 'caPrecedent'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'baisse' }" @click="risqueToggleSort('baisse')">Baisse <AppIcon v-if="risqueSortKey === 'baisse'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="px-4 py-3"><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'priorite' }" @click="risqueToggleSort('priorite')">Priorité <AppIcon v-if="risqueSortKey === 'priorite'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in sortedClientsARisque" :key="s.client.id" class="border-b border-gray-100">
                <td class="px-4 py-3 font-medium">{{ s.client.nom }}</td>
                <td class="px-4 py-3">{{ formatMoney(s.caRecent) }} FCFA</td>
                <td class="px-4 py-3">{{ formatMoney(s.caPrecedent) }} FCFA</td>
                <td class="px-4 py-3 text-red-600 font-bold">-{{ s.baisse }}%</td>
                <td class="px-4 py-3">
                  <span :class="prioriteClass(s.priorite)" class="px-2 py-1 rounded-full text-xs font-medium">{{ s.priorite }}</span>
                </td>
              </tr>
              <tr v-if="!clientsARisque.length">
                <td colspan="5" class="px-4 py-8 text-center text-gray-400">Aucun client à risque détecté</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Prévision des ventes -->
    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="trending-up" :size="16" /> Prévision des ventes</h3></div>
      <div class="panel-body">
        <div v-if="previsionVentes" class="space-y-4">
          <div class="stat-row">
            <div class="stat-item"><div class="val">{{ formatMoney(previsionVentes.moyenneMensuelle) }}</div><div class="lbl">Moyenne mensuelle</div></div>
            <div class="stat-item">
              <div class="val">
                <AppIcon :name="previsionVentes.tendance === 'hausse' ? 'trending-up' : previsionVentes.tendance === 'baisse' ? 'trending-down' : 'arrow-right'" :size="20" />
                {{ previsionVentes.tendance }}
              </div>
              <div class="lbl">Tendance</div>
            </div>
            <div class="stat-item"><div class="val">{{ Math.round(previsionVentes.r2 * 100) }}%</div><div class="lbl">Fiabilité (R²)</div></div>
          </div>
          <div v-if="previsionVentes.previsions?.length" style="margin-top:16px;">
            <h4 style="font-size:13px;font-weight:700;color:var(--texte);margin-bottom:8px;">Prévisions pour les 3 prochains mois</h4>
            <table>
              <thead>
                <tr>
                  <th><button type="button" class="th-sort" :class="{ 'is-sorted': prevSortKey === 'mois' }" @click="prevToggleSort('mois')">Mois <AppIcon v-if="prevSortKey === 'mois'" :name="prevSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                  <th><button type="button" class="th-sort" :class="{ 'is-sorted': prevSortKey === 'valeur' }" @click="prevToggleSort('valeur')">CA prévu <AppIcon v-if="prevSortKey === 'valeur'" :name="prevSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                  <th><button type="button" class="th-sort" :class="{ 'is-sorted': prevSortKey === 'confiance' }" @click="prevToggleSort('confiance')">Confiance <AppIcon v-if="prevSortKey === 'confiance'" :name="prevSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in sortedPrevisions" :key="p.mois">
                  <td>{{ formatMonth(p.mois) }}</td>
                  <td><strong>{{ formatMoney(p.valeur) }} FCFA</strong></td>
                  <td>{{ Math.round(p.confiance * 100) }}%</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p style="font-size:12px;color:var(--texte-sec);margin-top:8px;">{{ previsionVentes.message }}</p>
        </div>
        <div v-else style="text-align:center;padding:20px;color:var(--texte-sec);">Chargement...</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import { useTableSort } from '../../composables/useTableSort';

const reappro = ref([]);
const commandesClients = ref([]);
const clientsARisque = ref([]);
const previsionVentes = ref(null);
const loading = ref(true);

const reapproColumns = {
  produit: (s) => s?.produit?.nom,
  stock: (s) => s?.stockDisponible,
  ventesParJour: (s) => s?.ventesParJour,
  joursRestants: (s) => s?.joursRestants,
  qteRecommandee: (s) => s?.qteRecommandee,
  coutEstime: (s) => s?.coutEstime,
  priorite: (s) => s?.priorite,
};
const { sortKey: reapproSortKey, sortDir: reapproSortDir, toggleSort: reapproToggleSort, sorted: sortedReappro } = useTableSort(reappro, reapproColumns);

const commandesClientsColumns = {
  client: (s) => s?.client?.nom,
  derniereCommande: (s) => s?.derniereCommande,
  joursDepuisDerniere: (s) => s?.joursDepuisDerniere,
  frequenceHabituelle: (s) => s?.frequenceHabituelle,
  panierMoyen: (s) => s?.panierMoyen,
  priorite: (s) => s?.priorite,
};
const { sortKey: cmdSortKey, sortDir: cmdSortDir, toggleSort: cmdToggleSort, sorted: sortedCommandesClients } = useTableSort(commandesClients, commandesClientsColumns);

const risqueColumns = {
  client: (s) => s?.client?.nom,
  caRecent: (s) => s?.caRecent,
  caPrecedent: (s) => s?.caPrecedent,
  baisse: (s) => s?.baisse,
  priorite: (s) => s?.priorite,
};
const { sortKey: risqueSortKey, sortDir: risqueSortDir, toggleSort: risqueToggleSort, sorted: sortedClientsARisque } = useTableSort(clientsARisque, risqueColumns);

const previsionsColumns = {
  mois: (p) => p?.mois,
  valeur: (p) => p?.valeur,
  confiance: (p) => p?.confiance,
};
const { sortKey: prevSortKey, sortDir: prevSortDir, toggleSort: prevToggleSort, sorted: sortedPrevisions } = useTableSort(computed(() => previsionVentes.value?.previsions || []), previsionsColumns);

onMounted(async () => {
  loading.value = true;
  try {
    const [r, c, a, p] = await Promise.all([
      api.get('/suggestions/reapprovisionnement'),
      api.get('/suggestions/commandes-clients'),
      api.get('/suggestions/clients-a-risque'),
      api.get('/suggestions/prevision-ventes'),
    ]);
    reappro.value = r.data || [];
    commandesClients.value = c.data || [];
    clientsARisque.value = a.data || [];
    previsionVentes.value = p.data || null;
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatMonth(m) {
  const months = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];
  const [y, mo] = m.split('-');
  return months[parseInt(mo) - 1] + ' ' + y;
}
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
function prioriteClass(p) {
  const map = { critique: 'bg-red-100 text-red-700', haute: 'bg-orange-100 text-orange-700', moyenne: 'bg-yellow-100 text-yellow-700', faible: 'bg-gray-100 text-gray-700' };
  return map[p] || 'bg-gray-100 text-gray-700';
}
</script>
