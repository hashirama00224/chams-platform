<template>
  <div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button class="btn btn-ghost btn-sm" type="button" @click="charger">Réessayer</button>
    </div>

    <div v-if="loading" class="panel">
      <div class="panel-body text-center" style="padding:36px;color:var(--texte-sec);">
        <AppIcon name="clock" :size="16" /> Chargement du tableau de bord…
      </div>
    </div>

    <template v-else-if="!erreur">
      <!-- KPIs cliquables -->
      <div class="kpi-grid">
        <div
          class="kpi bleu"
          :class="{ 'kpi-click': peutFinances }"
          :role="peutFinances ? 'link' : undefined"
          :tabindex="peutFinances ? 0 : undefined"
          :title="peutFinances ? 'Voir les finances' : undefined"
          @click="allerVers('/admin/finances', peutFinances)"
          @keydown.enter.prevent="allerVers('/admin/finances', peutFinances)"
        >
          <div class="kpi-label">CA du jour</div>
          <div class="kpi-val">{{ formatMoney(dashboard.caJour) }} <small>FCFA</small></div>
          <div class="kpi-sub">{{ dashboard.nbCommandesJour || 0 }} commande(s) livrée(s) aujourd'hui</div>
          <div class="kpi-icon"><AppIcon name="trending-up" :size="30" /></div>
        </div>

        <div
          class="kpi vert"
          :class="{ 'kpi-click': peutFinances }"
          :role="peutFinances ? 'link' : undefined"
          :tabindex="peutFinances ? 0 : undefined"
          :title="peutFinances ? 'Voir les finances' : undefined"
          @click="allerVers('/admin/finances', peutFinances)"
          @keydown.enter.prevent="allerVers('/admin/finances', peutFinances)"
        >
          <div class="kpi-label">CA du mois</div>
          <div class="kpi-val">{{ formatMoney(dashboard.caMois) }} <small>FCFA</small></div>
          <div class="kpi-sub">{{ dashboard.nbCommandesMois || 0 }} commande(s) sur le mois</div>
          <div class="kpi-icon"><AppIcon name="wallet" :size="30" /></div>
        </div>

        <div
          class="kpi or"
          :class="{ 'kpi-click': peutTresorerie }"
          :role="peutTresorerie ? 'link' : undefined"
          :tabindex="peutTresorerie ? 0 : undefined"
          :title="peutTresorerie ? 'Voir la trésorerie' : undefined"
          @click="allerVers('/admin/tresorerie', peutTresorerie)"
          @keydown.enter.prevent="allerVers('/admin/tresorerie', peutTresorerie)"
        >
          <div class="kpi-label">Encaissements du mois</div>
          <div class="kpi-val">{{ formatMoney(dashboard.encaissementsMois) }} <small>FCFA</small></div>
          <div class="kpi-sub">dont {{ formatMoney(dashboard.encaissementsJour) }} aujourd'hui</div>
          <div class="kpi-icon"><AppIcon name="bank" :size="30" /></div>
        </div>

        <div
          class="kpi rouge"
          :class="{ 'kpi-click': peutFinances }"
          :role="peutFinances ? 'link' : undefined"
          :tabindex="peutFinances ? 0 : undefined"
          :title="peutFinances ? 'Voir les créances' : undefined"
          @click="allerVers('/admin/finances', peutFinances)"
          @keydown.enter.prevent="allerVers('/admin/finances', peutFinances)"
        >
          <div class="kpi-label">Créances clients</div>
          <div class="kpi-val" style="color:var(--rouge);">{{ formatMoney(dashboard.creances) }} <small>FCFA</small></div>
          <div class="kpi-sub">
            dont {{ formatMoney(dashboard.creancesEchues) }} échues ({{ dashboard.nbCreancesEchues || 0 }})
          </div>
          <div class="kpi-icon"><AppIcon name="credit-card" :size="30" /></div>
        </div>
      </div>

      <!-- À traiter -->
      <div class="panel" style="margin-bottom:16px;">
        <div class="panel-head"><h3><AppIcon name="clipboard" :size="16" /> À traiter</h3></div>
        <div class="panel-body">
          <div class="task-grid">
            <button
              type="button"
              class="task-tile"
              :disabled="!peutCommandes"
              @click="allerVers('/admin/commandes', peutCommandes)"
            >
              <span class="task-val">{{ dashboard.commandesAValider || 0 }}</span>
              <span class="task-lbl">Commandes à valider</span>
            </button>
            <button
              type="button"
              class="task-tile"
              :disabled="!peutCommandes"
              @click="allerVers('/admin/commandes', peutCommandes)"
            >
              <span class="task-val">{{ dashboard.commandesAPreparer || 0 }}</span>
              <span class="task-lbl">Commandes à préparer</span>
            </button>
            <button
              type="button"
              class="task-tile"
              :disabled="!peutCommandes"
              @click="allerVers('/admin/commandes', peutCommandes)"
            >
              <span class="task-val">{{ dashboard.commandesALivrer || 0 }}</span>
              <span class="task-lbl">Commandes à livrer</span>
            </button>
            <button
              type="button"
              class="task-tile"
              :class="{ 'task-danger': (dashboard.nbProduitsRupture || 0) > 0 }"
              :disabled="!routeStock"
              @click="allerVers(routeStock, !!routeStock)"
            >
              <span class="task-val">{{ dashboard.nbProduitsRupture || 0 }}</span>
              <span class="task-lbl">Produits en rupture</span>
            </button>
            <button
              type="button"
              class="task-tile"
              :class="{ 'task-warn': (dashboard.nbProduitsStockFaible || 0) > 0 }"
              :disabled="!routeStock"
              @click="allerVers(routeStock, !!routeStock)"
            >
              <span class="task-val">{{ dashboard.nbProduitsStockFaible || 0 }}</span>
              <span class="task-lbl">Produits en stock faible</span>
            </button>
            <button
              type="button"
              class="task-tile"
              :class="{ 'task-danger': (dashboard.nbProduitsPerimes || 0) > 0 }"
              :disabled="!routePeremption"
              @click="allerVers(routePeremption, !!routePeremption)"
            >
              <span class="task-val">{{ dashboard.nbProduitsPerimes || 0 }}</span>
              <span class="task-lbl">Produits périmés</span>
            </button>
            <button
              type="button"
              class="task-tile"
              :class="{ 'task-warn': (dashboard.nbProduitsPeremptionProche || 0) > 0 }"
              :disabled="!routePeremption"
              @click="allerVers(routePeremption, !!routePeremption)"
            >
              <span class="task-val">{{ dashboard.nbProduitsPeremptionProche || 0 }}</span>
              <span class="task-lbl">Péremption proche (30 j)</span>
            </button>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <!-- Activité 7 jours (réelle, basée sur les commandes livrées) -->
        <div class="panel">
          <div class="panel-head"><h3><AppIcon name="chart-bar" :size="16" /> Activité des 7 derniers jours (CA livré)</h3></div>
          <div class="panel-body">
            <div v-if="activite.length" class="chart-bars">
              <div
                v-for="jour in activite"
                :key="jour.date"
                class="chart-col"
                :title="`${jour.label} : ${formatMoney(jour.ca)} FCFA — ${jour.nb} commande(s) livrée(s)`"
              >
                <div class="chart-val">{{ jour.ca > 0 ? formatCourt(jour.ca) : '' }}</div>
                <div class="chart-track">
                  <div class="chart-bar" :style="{ height: hauteurBar(jour.ca) + '%' }"></div>
                </div>
                <div class="chart-label">{{ jour.label }}</div>
              </div>
            </div>
            <div v-else class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune activité sur les 7 derniers jours</div>
          </div>
        </div>

        <!-- Performance cumulée -->
        <div class="panel">
          <div class="panel-head"><h3><AppIcon name="activity" :size="16" /> Performance cumulée</h3></div>
          <div class="panel-body" style="font-size:13px;line-height:1.8;">
            <div class="perf-row">
              <span>Chiffre d'affaires livré</span>
              <strong>{{ formatMoney(dashboard.ca) }} FCFA</strong>
            </div>
            <div class="perf-row">
              <span>Coût d'achat</span>
              <strong>{{ formatMoney(dashboard.coutAchat) }} FCFA</strong>
            </div>
            <div class="perf-row">
              <span>Commissions & carburant</span>
              <strong>{{ formatMoney(dashboard.commissions) }} FCFA</strong>
            </div>
            <div class="perf-row">
              <span>Bénéfice</span>
              <strong :style="{ color: (dashboard.benefice || 0) >= 0 ? 'var(--vert)' : 'var(--rouge)' }">
                {{ formatMoney(dashboard.benefice) }} FCFA ({{ dashboard.tauxMarge || 0 }}%)
              </strong>
            </div>
            <div class="perf-row">
              <span>Valeur du stock</span>
              <strong>{{ formatMoney(dashboard.valeurStock) }} FCFA</strong>
            </div>
            <div class="perf-row" style="border-bottom:0;">
              <span>Produits au catalogue</span>
              <strong>{{ dashboard.nbProduits || 0 }}</strong>
            </div>
          </div>
        </div>
      </div>

      <!-- Dernières commandes -->
      <div class="panel" style="margin-top:16px;">
        <div class="panel-head">
          <h3><AppIcon name="clipboard" :size="15" /> Dernières commandes</h3>
          <div class="row">
            <button v-if="recentCommandes.length" class="btn btn-ghost btn-sm" type="button" @click="exporterCommandes">
              <AppIcon name="download" :size="14" /> Exporter
            </button>
            <button v-if="peutCommandes" class="btn btn-ghost btn-sm" type="button" @click="allerVers('/admin/commandes', peutCommandes)">
              Voir tout
            </button>
          </div>
        </div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead>
              <tr>
                <th>N°</th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'clientNom' }" @click="toggleSort('clientNom')">Client <AppIcon v-if="sortKey === 'clientNom'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'total' }" @click="toggleSort('total')">Montant <AppIcon v-if="sortKey === 'total'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'statut' }" @click="toggleSort('statut')">Statut <AppIcon v-if="sortKey === 'statut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'paiementStatut' }" @click="toggleSort('paiementStatut')">Paiement <AppIcon v-if="sortKey === 'paiementStatut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in sortedCommandes" :key="c.id">
                <td><strong>{{ c.num }}</strong></td>
                <td>{{ c.clientNom }}</td>
                <td><strong>{{ formatMoney(c.total) }} FCFA</strong></td>
                <td><span class="badge" :class="statutBadge(c.statut)">{{ c.statut }}</span></td>
                <td><span class="badge" :class="paiementBadge(c.paiementStatut)">{{ c.paiementStatut }}</span></td>
              </tr>
              <tr v-if="!sortedCommandes.length">
                <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune commande enregistrée</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';

const router = useRouter();
const auth = useAuthStore();

const dashboard = ref({});
const recentCommandes = ref([]);
const loading = ref(true);
const erreur = ref('');

const role = computed(() => auth.user?.role);
const peutFinances = computed(() => can(role.value, 'screen.finances'));
const peutTresorerie = computed(() => can(role.value, 'screen.tresorerie'));
const peutCommandes = computed(() => can(role.value, 'screen.commandes'));
const peutProduits = computed(() => can(role.value, 'screen.produits'));
const peutAlertes = computed(() => can(role.value, 'screen.alertes'));

const routeStock = computed(() => {
  if (peutProduits.value) return '/admin/produits';
  if (peutAlertes.value) return '/admin/alertes';
  return '';
});

const peutPeremption = computed(() => can(role.value, 'screen.peremption'));
const routePeremption = computed(() => (peutPeremption.value ? '/admin/achats/peremption' : ''));

const activite = computed(() => dashboard.value.activite7Jours || []);
const maxCa = computed(() => Math.max(...activite.value.map((j) => Number(j.ca || 0)), 1));

function hauteurBar(ca) {
  const valeur = Number(ca || 0);
  if (valeur <= 0) return 0;
  return Math.max(4, Math.round((valeur / maxCa.value) * 100));
}

function formatCourt(n) {
  const v = Number(n || 0);
  if (v >= 1000000) return `${(v / 1000000).toFixed(1).replace('.', ',')}M`;
  if (v >= 1000) return `${Math.round(v / 1000)}k`;
  return String(Math.round(v));
}

const columnKeyMap = {
  clientNom: (c) => c.clientNom,
  total: (c) => c.total,
  statut: (c) => c.statut,
  paiementStatut: (c) => c.paiementStatut,
};
const { sortKey, sortDir, toggleSort, sorted: sortedCommandes } = useTableSort(recentCommandes, columnKeyMap);

function exporterCommandes() {
  exporterLignesCSV('dashboard-commandes', sortedCommandes.value, ['id', 'num', 'clientNom', 'total', 'statut', 'paiementStatut']);
}

function allerVers(path, autorise) {
  if (autorise && path) router.push(path);
}

async function charger() {
  loading.value = true;
  erreur.value = '';
  try {
    const requetes = [api.get('/finances/dashboard')];
    if (peutCommandes.value) requetes.push(api.get('/commandes?limit=5'));
    const [finRes, cmdRes] = await Promise.all(requetes);
    dashboard.value = finRes.data || {};
    recentCommandes.value = cmdRes?.data?.data || [];
  } catch (err) {
    dashboard.value = {};
    recentCommandes.value = [];
    erreur.value = err.response?.data?.message || 'Impossible de charger le tableau de bord. Vérifiez votre connexion et réessayez.';
  } finally {
    loading.value = false;
  }
}

onMounted(charger);

function formatMoney(n) { return Math.round(Number(n || 0)).toLocaleString('fr-FR'); }
function statutBadge(s) {
  const map = { 'BROUILLON': 'badge-gris', 'EN_ATTENTE_VALIDATION': 'badge-or', 'VALIDEE': 'badge-bleu', 'EN_PREPARATION': 'badge-or', 'PRETE': 'badge-bleu', 'EXPEDIEE': 'badge-bleu', 'LIVREE': 'badge-vert', 'ANNULEE': 'badge-rouge' };
  return map[s] || 'badge-gris';
}
function paiementBadge(s) {
  if (s === 'PAYE_COMPTANT' || s === 'PAYE') return 'badge-vert';
  if (s === 'PARTIELLEMENT_PAYE' || s === 'PARTIEL') return 'badge-or';
  return 'badge-rouge';
}
</script>

<style scoped>
.kpi-val small {
  font-size: 12px;
  font-weight: 600;
  opacity: 0.75;
}

.kpi-click {
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.kpi-click:hover,
.kpi-click:focus-visible {
  transform: translateY(-2px);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.18);
  outline: none;
}

.task-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
}

.task-tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid var(--gris-bord, rgba(148, 163, 184, 0.25));
  background: var(--gris-bg, rgba(148, 163, 184, 0.08));
  color: var(--c-text);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease;
}

.task-tile:hover:not(:disabled),
.task-tile:focus-visible:not(:disabled) {
  border-color: var(--bleu, #3d5afe);
  transform: translateY(-1px);
  outline: none;
}

.task-tile:disabled {
  cursor: default;
  opacity: 0.65;
}

.task-val {
  font-size: 22px;
  font-weight: 800;
  line-height: 1.1;
}

.task-lbl {
  font-size: 12px;
  color: var(--texte-sec, #94a3b8);
}

.task-danger .task-val { color: var(--rouge, #ef4444); }
.task-warn .task-val { color: var(--orange, #f59e0b); }

.chart-bars {
  display: flex;
  align-items: stretch;
  gap: 8px;
  height: 150px;
  padding: 0 4px;
}

.chart-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  height: 100%;
}

.chart-val {
  height: 16px;
  font-size: 10px;
  font-weight: 700;
  color: var(--bleu-fonce, #1e3a8a);
  white-space: nowrap;
}

.chart-track {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.chart-bar {
  width: 70%;
  max-width: 42px;
  border-radius: 4px 4px 0 0;
  background: linear-gradient(180deg, var(--c-blue, #3d5afe), var(--c-blue-700, #1e3a8a));
  transition: height 0.4s ease;
  min-height: 0;
}

.chart-label {
  font-size: 10px;
  color: var(--texte-sec, #94a3b8);
  white-space: nowrap;
}

.perf-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--gris-clair, rgba(148, 163, 184, 0.2));
}

.perf-row span {
  color: var(--texte-sec, #94a3b8);
}
</style>
