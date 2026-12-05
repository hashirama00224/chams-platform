<template>
  <div>
    <!-- KPIs -->
    <div class="kpi-grid">
      <div class="kpi bleu">
        <div class="kpi-label">Clients</div>
        <div class="kpi-val">{{ stats.clients }}</div>
        <div class="kpi-sub">Points de vente actifs</div>
        <div class="kpi-icon"><AppIcon name="store" :size="30" /></div>
      </div>
      <div class="kpi vert">
        <div class="kpi-label">Produits</div>
        <div class="kpi-val">{{ stats.produits }}</div>
        <div class="kpi-sub">En catalogue</div>
        <div class="kpi-icon"><AppIcon name="package" :size="30" /></div>
      </div>
      <div class="kpi or">
        <div class="kpi-label">Commandes</div>
        <div class="kpi-val">{{ stats.commandes }}</div>
        <div class="kpi-sub">Total enregistrées</div>
        <div class="kpi-icon"><AppIcon name="cart" :size="30" /></div>
      </div>
      <div class="kpi rouge">
        <div class="kpi-label">Alertes stock</div>
        <div class="kpi-val" style="color:var(--rouge);">{{ stats.alertes }}</div>
        <div class="kpi-sub">Ruptures + stock faible</div>
        <div class="kpi-icon"><AppIcon name="alert-triangle" :size="30" /></div>
      </div>
    </div>

    <!-- État de santé de l'entreprise -->
    <div class="panel" style="margin-bottom:16px;">
      <div class="panel-head"><h3><AppIcon name="activity" :size="16" /> État de santé de l'entreprise</h3></div>
      <div class="panel-body">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;">
          <div v-for="indicator in healthIndicators" :key="indicator.label" style="text-align:center;padding:16px;background:var(--gris-bg);border-radius:10px;">
            <div style="margin-bottom:8px;"><AppIcon :name="indicator.icon" :size="28" /></div>
            <div style="font-size:14px;font-weight:700;" :style="{ color: indicator.color }">{{ indicator.value }}</div>
            <div style="font-size:11px;color:var(--texte-sec);margin-top:4px;">{{ indicator.label }}</div>
            <div style="font-size:10px;color:var(--texte-sec);margin-top:2px;">{{ indicator.status }}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <!-- Actions rapides -->
      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="clipboard" :size="16" /> Actions rapides</h3></div>
        <div class="panel-body" style="display:flex;flex-wrap:wrap;gap:10px;">
          <button class="btn btn-ghost" @click="$router.push('/admin/clients')"><AppIcon name="store" :size="15" /> Gérer les clients</button>
          <button class="btn btn-ghost" @click="$router.push('/admin/produits')"><AppIcon name="package" :size="15" /> Gérer le stock</button>
          <button class="btn btn-nouveau" @click="$router.push('/admin/commandes')"><AppIcon name="cart" :size="15" /> Gérer les commandes</button>
          <button class="btn btn-delete" @click="$router.push('/admin/alertes')"><AppIcon name="alert-triangle" :size="15" /> Voir les alertes</button>
        </div>
      </div>

      <!-- Résumé de la situation -->
      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="chart-bar" :size="16" /> Résumé de la situation</h3></div>
        <div class="panel-body" style="font-size:13px;line-height:1.8;">
          <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--gris-clair);">
            <span style="color:var(--texte-sec);">Clients actifs</span>
            <strong>{{ stats.clients }}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--gris-clair);">
            <span style="color:var(--texte-sec);">Produits en catalogue</span>
            <strong>{{ stats.produits }}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--gris-clair);">
            <span style="color:var(--texte-sec);">Commandes totales</span>
            <strong>{{ stats.commandes }}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--gris-clair);">
            <span style="color:var(--texte-sec);">Alertes stock</span>
            <strong :style="{ color: stats.alertes > 0 ? 'var(--rouge)' : 'var(--vert)' }">{{ stats.alertes }}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:6px 0;">
            <span style="color:var(--texte-sec);">Base de données</span>
            <strong style="color:var(--c-text);"><AppIcon name="check-circle" :size="16" style="color:var(--c-success);" /> Connectée</strong>
          </div>
        </div>
      </div>
    </div>

    <!-- Graphique d'activité -->
    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="trending-up" :size="16" /> Activité récente</h3></div>
      <div class="panel-body">
        <div style="display:flex;align-items:flex-end;gap:8px;height:120px;padding:0 4px;">
          <div v-for="(bar, i) in chartBars" :key="i" style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end;">
            <div style="font-size:10px;font-weight:700;color:var(--bleu-fonce);">{{ bar.val > 0 ? bar.val : '' }}</div>
            <div :style="{ width: '100%', height: Math.max(4, (bar.val / maxBar) * 100) + 'px', background: bar.val > 0 ? 'linear-gradient(180deg, var(--c-blue), var(--c-blue-700))' : 'var(--gris-bord)', borderRadius: '4px 4px 0 0', transition: 'height 0.5s' }"></div>
            <div style="font-size:10px;color:var(--texte-sec);">{{ bar.label }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Dernières commandes -->
    <div class="panel">
      <div class="panel-head">
        <h3><AppIcon name="clipboard" :size="15" /> Dernières commandes</h3>
        <div class="row">
          <button class="btn btn-ghost btn-sm" @click="exporterCommandes"><AppIcon name="download" :size="14" /> Exporter</button>
          <button class="btn btn-ghost btn-sm" @click="$router.push('/admin/commandes')">Voir tout</button>
        </div>
      </div>
      <div class="panel-body" style="padding:0;">
        <table v-if="!loading">
          <thead>
            <tr>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'clientNom' }" @click="toggleSort('clientNom')">Client <AppIcon v-if="sortKey === 'clientNom'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'total' }" @click="toggleSort('total')">Montant <AppIcon v-if="sortKey === 'total'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'statut' }" @click="toggleSort('statut')">Statut <AppIcon v-if="sortKey === 'statut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'paiementStatut' }" @click="toggleSort('paiementStatut')">Paiement <AppIcon v-if="sortKey === 'paiementStatut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in sortedCommandes" :key="c.id">
              <td>{{ c.clientNom }}</td>
              <td><strong>{{ formatMoney(c.total) }} FCFA</strong></td>
              <td><span class="badge" :class="statutBadge(c.statut)">{{ c.statut }}</span></td>
              <td><span class="badge" :class="paiementBadge(c.paiementStatut)">{{ c.paiementStatut }}</span></td>
            </tr>
            <tr v-if="!sortedCommandes.length">
              <td colspan="4" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune commande enregistrée</td>
            </tr>
          </tbody>
        </table>
        <div v-else class="text-center" style="padding:40px;color:var(--texte-sec);">Chargement des commandes…</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import api from '../../services/api';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';

const router = useRouter();
const stats = ref({ clients: 0, produits: 0, commandes: 0, alertes: 0 });
const recentCommandes = ref([]);
const loading = ref(true);
const healthIndicators = ref([
  { icon: 'store', label: 'Clients', value: '0', color: 'var(--c-heading)', status: 'Actifs' },
  { icon: 'package', label: 'Stock', value: '0', color: 'var(--c-heading)', status: 'Produits' },
  { icon: 'cart', label: 'Commandes', value: '0', color: 'var(--c-heading)', status: 'Total' },
  { icon: 'alert-triangle', label: 'Alertes', value: '0', color: 'var(--c-heading)', status: 'À traiter' },
]);
const chartBars = ref([
  { label: 'Lun', val: 0 },
  { label: 'Mar', val: 0 },
  { label: 'Mer', val: 0 },
  { label: 'Jeu', val: 0 },
  { label: 'Ven', val: 0 },
  { label: 'Sam', val: 0 },
  { label: 'Dim', val: 0 },
]);

const maxBar = computed(() => Math.max(...chartBars.value.map(b => b.val), 1));

// Phase 4 — tri + export du tableau « Dernières commandes »
const columnKeyMap = {
  clientNom: (c) => c.clientNom,
  total: (c) => c.total,
  statut: (c) => c.statut,
  paiementStatut: (c) => c.paiementStatut,
};
const { sortKey, sortDir, toggleSort, sorted: sortedCommandes } = useTableSort(recentCommandes, columnKeyMap);

async function exporterCommandes() {
  exporterLignesCSV('dashboard-commandes', sortedCommandes.value, ['id', 'clientNom', 'total', 'statut', 'paiementStatut']);
}

onMounted(async () => {
  try {
    const [clients, produits, commandes, alertes, recentCmds] = await Promise.all([
      api.get('/clients?limit=1'),
      api.get('/produits?limit=1'),
      api.get('/commandes?limit=1'),
      api.get('/produits/alertes'),
      api.get('/commandes?limit=5'),
    ]);
    stats.value.clients = clients.data.meta?.total || 0;
    stats.value.produits = produits.data.meta?.total || 0;
    stats.value.commandes = commandes.data.meta?.total || 0;
    stats.value.alertes = alertes.data.total || 0;
    recentCommandes.value = recentCmds.data.data || [];

    // Update health indicators
    healthIndicators.value[0].value = stats.value.clients;
    healthIndicators.value[1].value = stats.value.produits;
    healthIndicators.value[2].value = stats.value.commandes;
    healthIndicators.value[3].value = stats.value.alertes;
    healthIndicators.value[3].color = 'var(--c-heading)';
    healthIndicators.value[3].status = stats.value.alertes > 0 ? 'À traiter' : 'OK';

    // Simulate chart data from recent commands
    const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    const today = new Date();
    const weekData = {};
    days.forEach(d => weekData[d] = 0);
    recentCommandes.value.forEach(c => {
      const d = new Date(c.date);
      const dayName = days[d.getDay()];
      weekData[dayName] = (weekData[dayName] || 0) + (c.total || 0);
    });
    chartBars.value = days.map(d => ({ label: d, val: weekData[d] || 0 }));

  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
  }
});

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function statutBadge(s) {
  const map = { 'BROUILLON': 'badge-gris', 'EN_ATTENTE_VALIDATION': 'badge-or', 'VALIDEE': 'badge-bleu', 'EN_PREPARATION': 'badge-or', 'PRETE': 'badge-bleu', 'EXPEDIEE': 'badge-bleu', 'LIVREE': 'badge-vert', 'ANNULEE': 'badge-rouge' };
  return map[s] || 'badge-gris';
}
function paiementBadge(s) {
  if (s === 'PAYE_COMPTANT') return 'badge-vert';
  if (s === 'PARTIELLEMENT_PAYE') return 'badge-or';
  return 'badge-rouge';
}
</script>
