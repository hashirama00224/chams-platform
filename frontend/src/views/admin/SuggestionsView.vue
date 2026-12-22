<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="sparkles" :size="20" /> Suggestions intelligentes</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Recommandations de réapprovisionnement, clients à relancer et prévisions de ventes.
        </p>
      </div>
      <button class="btn btn-ghost" @click="charger" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;">
      <AppIcon name="alert-triangle" :size="16" /> {{ erreur }}
    </div>

    <TableSkeleton v-if="loading" :rows="8" :cols="6" label="Chargement des suggestions…" />

    <template v-else>
      <div class="stat-row" style="margin-bottom:16px;">
        <div class="stat-item"><div class="val">{{ reappro.length }}</div><div class="lbl">Produits à réapprovisionner</div></div>
        <div class="stat-item"><div class="val">{{ nbCritiques }}</div><div class="lbl">Priorité critique</div></div>
        <div class="stat-item"><div class="val">{{ commandesClients.length }}</div><div class="lbl">Clients à relancer</div></div>
        <div class="stat-item"><div class="val">{{ clientsARisque.length }}</div><div class="lbl">Clients à risque</div></div>
      </div>

      <!-- Réapprovisionnement -->
      <div class="panel">
        <div class="panel-head">
          <h3><AppIcon name="package" :size="16" /> Suggestions de réapprovisionnement</h3>
        </div>
        <div class="panel-body" style="padding:0;overflow-x:auto;">
          <table v-mobile-cards="['Priorité']">
            <thead>
              <tr>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'produit' }" @click="reapproToggleSort('produit')">Produit <AppIcon v-if="reapproSortKey === 'produit'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'stock' }" @click="reapproToggleSort('stock')">Stock dispo <AppIcon v-if="reapproSortKey === 'stock'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'ventesParJour' }" @click="reapproToggleSort('ventesParJour')">Ventes/jour <AppIcon v-if="reapproSortKey === 'ventesParJour'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'joursRestants' }" @click="reapproToggleSort('joursRestants')">Jours restants <AppIcon v-if="reapproSortKey === 'joursRestants'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'qteRecommandee' }" @click="reapproToggleSort('qteRecommandee')">Qté à commander <AppIcon v-if="reapproSortKey === 'qteRecommandee'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'coutEstime' }" @click="reapproToggleSort('coutEstime')">Coût estimé <AppIcon v-if="reapproSortKey === 'coutEstime'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': reapproSortKey === 'priorite' }" @click="reapproToggleSort('priorite')">Priorité <AppIcon v-if="reapproSortKey === 'priorite'" :name="reapproSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in sortedReappro" :key="s.produit.id">
                <td>
                  <strong>{{ s.produit.nom }}</strong>
                  <div style="font-size:11px;color:var(--texte-sec);">
                    {{ s.produit.categorie || 'Autre' }}<template v-if="s.produit.fournisseur"> · {{ s.produit.fournisseur }}</template>
                  </div>
                </td>
                <td class="text-right">{{ s.stockDisponible }}</td>
                <td class="text-right">{{ s.ventesParJour }}</td>
                <td class="text-right">{{ s.joursRestants !== null && s.joursRestants !== undefined ? s.joursRestants + ' j' : '—' }}</td>
                <td class="text-right"><strong style="color:var(--or);">{{ s.qteRecommandee }}</strong></td>
                <td class="text-right">{{ formatMontant(s.coutEstime) }} FCFA</td>
                <td><span class="badge" :class="prioriteClass(s.priorite)">{{ prioriteLabel(s.priorite) }}</span></td>
              </tr>
              <tr v-if="!sortedReappro.length">
                <td colspan="7" class="text-center" style="color:var(--vert);padding:24px;">
                  <AppIcon name="check-circle" :size="16" /> Aucun réapprovisionnement nécessaire : le stock est suffisant.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Clients à relancer -->
      <div class="panel">
        <div class="panel-head">
          <h3><AppIcon name="phone" :size="16" /> Clients à relancer (commande due)</h3>
        </div>
        <div class="panel-body" style="padding:0;overflow-x:auto;">
          <table v-mobile-cards="['Priorité']">
            <thead>
              <tr>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'client' }" @click="cmdToggleSort('client')">Client <AppIcon v-if="cmdSortKey === 'client'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'derniereCommande' }" @click="cmdToggleSort('derniereCommande')">Dernière commande <AppIcon v-if="cmdSortKey === 'derniereCommande'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'joursDepuisDerniere' }" @click="cmdToggleSort('joursDepuisDerniere')">Jours depuis <AppIcon v-if="cmdSortKey === 'joursDepuisDerniere'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'frequenceHabituelle' }" @click="cmdToggleSort('frequenceHabituelle')">Fréquence habituelle <AppIcon v-if="cmdSortKey === 'frequenceHabituelle'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'panierMoyen' }" @click="cmdToggleSort('panierMoyen')">Panier moyen <AppIcon v-if="cmdSortKey === 'panierMoyen'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': cmdSortKey === 'priorite' }" @click="cmdToggleSort('priorite')">Priorité <AppIcon v-if="cmdSortKey === 'priorite'" :name="cmdSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in sortedCommandesClients" :key="s.client.id">
                <td>
                  <strong>{{ s.client.nom }}</strong>
                  <div v-if="s.client.tel" style="font-size:11px;color:var(--texte-sec);">{{ s.client.tel }}</div>
                </td>
                <td>{{ formatDate(s.derniereCommande) }}</td>
                <td class="text-right">{{ s.joursDepuisDerniere }} j</td>
                <td class="text-right">{{ s.frequenceHabituelle }} j</td>
                <td class="text-right">{{ formatMontant(s.panierMoyen) }} FCFA</td>
                <td><span class="badge" :class="prioriteClass(s.priorite)">{{ prioriteLabel(s.priorite) }}</span></td>
              </tr>
              <tr v-if="!sortedCommandesClients.length">
                <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">
                  Aucun client à relancer pour l'instant.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Clients à risque -->
      <div class="panel">
        <div class="panel-head">
          <h3><AppIcon name="alert-triangle" :size="16" /> Clients à risque (baisse d'activité)</h3>
        </div>
        <div class="panel-body" style="padding:0;overflow-x:auto;">
          <table v-mobile-cards="['Priorité']">
            <thead>
              <tr>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'client' }" @click="risqueToggleSort('client')">Client <AppIcon v-if="risqueSortKey === 'client'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'caRecent' }" @click="risqueToggleSort('caRecent')">CA 30 derniers j <AppIcon v-if="risqueSortKey === 'caRecent'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'caPrecedent' }" @click="risqueToggleSort('caPrecedent')">CA 30-60 j <AppIcon v-if="risqueSortKey === 'caPrecedent'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'baisse' }" @click="risqueToggleSort('baisse')">Baisse <AppIcon v-if="risqueSortKey === 'baisse'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': risqueSortKey === 'priorite' }" @click="risqueToggleSort('priorite')">Priorité <AppIcon v-if="risqueSortKey === 'priorite'" :name="risqueSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in sortedClientsARisque" :key="s.client.id">
                <td>
                  <strong>{{ s.client.nom }}</strong>
                  <div v-if="s.client.tel" style="font-size:11px;color:var(--texte-sec);">{{ s.client.tel }}</div>
                </td>
                <td class="text-right">{{ formatMontant(s.caRecent) }} FCFA</td>
                <td class="text-right">{{ formatMontant(s.caPrecedent) }} FCFA</td>
                <td class="text-right"><strong style="color:var(--rouge);">-{{ s.baisse }}%</strong></td>
                <td><span class="badge" :class="prioriteClass(s.priorite)">{{ prioriteLabel(s.priorite) }}</span></td>
              </tr>
              <tr v-if="!sortedClientsARisque.length">
                <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:24px;">
                  Aucun client à risque détecté.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Prévision des ventes -->
      <div class="panel">
        <div class="panel-head">
          <h3><AppIcon name="trending-up" :size="16" /> Prévision des ventes</h3>
        </div>
        <div class="panel-body">
          <template v-if="previsionVentes && previsionVentes.previsions && previsionVentes.previsions.length">
            <div class="stat-row">
              <div class="stat-item"><div class="val">{{ formatMontant(previsionVentes.moyenneMensuelle) }}</div><div class="lbl">Moyenne mensuelle (FCFA)</div></div>
              <div class="stat-item">
                <div class="val">
                  <AppIcon :name="previsionVentes.tendance === 'hausse' ? 'trending-up' : previsionVentes.tendance === 'baisse' ? 'trending-down' : 'arrow-right'" :size="18" />
                  {{ tendanceLabel(previsionVentes.tendance) }}
                </div>
                <div class="lbl">Tendance</div>
              </div>
              <div class="stat-item"><div class="val">{{ Math.round((previsionVentes.r2 || 0) * 100) }}%</div><div class="lbl">Fiabilité (R²)</div></div>
            </div>

            <div style="margin-top:16px;overflow-x:auto;">
              <h4 style="font-size:13px;font-weight:700;color:var(--texte);margin-bottom:8px;">Prévisions pour les 3 prochains mois</h4>
              <table v-mobile-cards="['CA prévu']">
                <thead>
                  <tr>
                    <th><button type="button" class="th-sort" :class="{ 'is-sorted': prevSortKey === 'mois' }" @click="prevToggleSort('mois')">Mois <AppIcon v-if="prevSortKey === 'mois'" :name="prevSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                    <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': prevSortKey === 'valeur' }" @click="prevToggleSort('valeur')">CA prévu <AppIcon v-if="prevSortKey === 'valeur'" :name="prevSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                    <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': prevSortKey === 'confiance' }" @click="prevToggleSort('confiance')">Confiance <AppIcon v-if="prevSortKey === 'confiance'" :name="prevSortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="p in sortedPrevisions" :key="p.mois">
                    <td>{{ formatMonth(p.mois) }}</td>
                    <td class="text-right"><strong>{{ formatMontant(p.valeur) }} FCFA</strong></td>
                    <td class="text-right">{{ Math.round((p.confiance || 0) * 100) }}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="previsionVentes.message" style="font-size:12px;color:var(--texte-sec);margin-top:10px;">{{ previsionVentes.message }}</p>
          </template>
          <p v-else style="color:var(--texte-sec);font-size:13px;margin:0;text-align:center;padding:12px;">
            <AppIcon name="info" :size="15" /> {{ previsionVentes?.message || 'Pas assez de données pour une prévision.' }}
          </p>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import { useTableSort } from '../../composables/useTableSort';
import { formatMontant, formatDateCourte } from '../../utils/documents';
import TableSkeleton from '../../components/common/TableSkeleton.vue';

const reappro = ref([]);
const commandesClients = ref([]);
const clientsARisque = ref([]);
const previsionVentes = ref(null);
const loading = ref(true);
const erreur = ref('');

const nbCritiques = computed(() => reappro.value.filter((s) => s.priorite === 'critique').length);

const reapproColumns = {
  produit: (s) => s?.produit?.nom,
  stock: (s) => s?.stockDisponible,
  ventesParJour: (s) => s?.ventesParJour,
  joursRestants: (s) => s?.joursRestants,
  qteRecommandee: (s) => s?.qteRecommandee,
  coutEstime: (s) => s?.coutEstime,
  priorite: (s) => ({ critique: 0, haute: 1, moyenne: 2, faible: 3 }[s?.priorite] ?? 4),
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
const { sortKey: prevSortKey, sortDir: prevSortDir, toggleSort: prevToggleSort, sorted: sortedPrevisions } = useTableSort(
  computed(() => previsionVentes.value?.previsions || []),
  previsionsColumns,
);

async function charger() {
  loading.value = true;
  erreur.value = '';
  try {
    const [r, c, a, p] = await Promise.all([
      api.get('/suggestions/reapprovisionnement'),
      api.get('/suggestions/commandes-clients'),
      api.get('/suggestions/clients-a-risque'),
      api.get('/suggestions/prevision-ventes'),
    ]);
    reappro.value = Array.isArray(r.data) ? r.data : [];
    commandesClients.value = Array.isArray(c.data) ? c.data : [];
    clientsARisque.value = Array.isArray(a.data) ? a.data : [];
    previsionVentes.value = p.data || null;
  } catch (err) {
    console.error(err);
    erreur.value = err.response?.data?.message || 'Impossible de charger les suggestions.';
  } finally {
    loading.value = false;
  }
}

onMounted(charger);

function formatDate(d) {
  return formatDateCourte(d);
}
function formatMonth(m) {
  if (!m) return '—';
  const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  const [y, mo] = String(m).split('-');
  return `${months[parseInt(mo, 10) - 1] || mo} ${y}`;
}
function prioriteLabel(p) {
  const map = { critique: 'Critique', haute: 'Haute', moyenne: 'Moyenne', faible: 'Faible' };
  return map[p] || 'Faible';
}
function prioriteClass(p) {
  const map = { critique: 'badge-rouge', haute: 'badge-or', moyenne: 'badge-bleu', faible: 'badge-gris' };
  return map[p] || 'badge-gris';
}
function tendanceLabel(t) {
  const map = { hausse: 'En hausse', baisse: 'En baisse', stable: 'Stable' };
  return map[t] || 'Stable';
}
</script>
