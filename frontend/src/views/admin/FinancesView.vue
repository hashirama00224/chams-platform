<template>
  <div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="charger">Réessayer</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi bleu">
        <div class="kpi-label">CA total</div>
        <div class="kpi-val">{{ formatMoney(dashboard.ca) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="wallet" :size="30" /></div>
      </div>
      <div class="kpi vert">
        <div class="kpi-label">Bénéfice total</div>
        <div class="kpi-val">{{ formatMoney(dashboard.benefice) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="trending-up" :size="30" /></div>
      </div>
      <div class="kpi or">
        <div class="kpi-label">Coût achats</div>
        <div class="kpi-val">{{ formatMoney(dashboard.coutAchat) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="store" :size="30" /></div>
      </div>
      <div class="kpi rouge">
        <div class="kpi-label">Commissions livreur</div>
        <div class="kpi-val">{{ formatMoney(dashboard.commissions) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="truck" :size="30" /></div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="calendar" :size="16" /> Synthèse par mois</h3><button class="btn btn-ghost btn-sm" @click="exporterSynthese"><AppIcon name="download" :size="14" /> Exporter</button></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead>
              <tr>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeySynthese === 'mois' }" @click="toggleSortSynthese('mois')">Mois <AppIcon v-if="sortKeySynthese === 'mois'" :name="sortDirSynthese === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeySynthese === 'ca' }" @click="toggleSortSynthese('ca')">CA <AppIcon v-if="sortKeySynthese === 'ca'" :name="sortDirSynthese === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeySynthese === 'achats' }" @click="toggleSortSynthese('achats')">Achats <AppIcon v-if="sortKeySynthese === 'achats'" :name="sortDirSynthese === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeySynthese === 'benefice' }" @click="toggleSortSynthese('benefice')">Bénéfice <AppIcon v-if="sortKeySynthese === 'benefice'" :name="sortDirSynthese === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeySynthese === 'marge' }" @click="toggleSortSynthese('marge')">Marge <AppIcon v-if="sortKeySynthese === 'marge'" :name="sortDirSynthese === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in sortedSynthese" :key="m.mois">
                <td>{{ m.mois }}</td>
                <td>{{ formatMoney(m.ca) }}</td>
                <td>{{ formatMoney(m.achats) }}</td>
                <td style="font-weight:700;color:var(--vert);">{{ formatMoney(m.benefice) }}</td>
                <td>{{ m.marge }}%</td>
              </tr>
              <tr v-if="loading">
                <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des données financières…</td>
              </tr>
              <tr v-else-if="!sortedSynthese.length">
                <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune donnée</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="credit-card" :size="16" /> Créances clients</h3><button class="btn btn-ghost btn-sm" @click="exporterCreances"><AppIcon name="download" :size="14" /> Exporter</button></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead>
              <tr>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyCreances === 'client' }" @click="toggleSortCreances('client')">Client <AppIcon v-if="sortKeyCreances === 'client'" :name="sortDirCreances === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyCreances === 'reste' }" @click="toggleSortCreances('reste')">Reste à payer <AppIcon v-if="sortKeyCreances === 'reste'" :name="sortDirCreances === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyCreances === 'echeance' }" @click="toggleSortCreances('echeance')">Échéance <AppIcon v-if="sortKeyCreances === 'echeance'" :name="sortDirCreances === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in sortedCreances" :key="c.commande?.id">
                <td>
                  {{ c.commande?.clientNom }}
                  <small v-if="c.commande?.num" style="display:block;font-size:11.5px;color:var(--texte-sec);">{{ c.commande.num }}</small>
                </td>
                <td><strong style="color:var(--rouge);">{{ formatMoney(c.reste) }} FCFA</strong></td>
                <td>{{ c.commande?.echeance ? formatDate(c.commande.echeance) : '—' }} <span v-if="c.retard" class="badge badge-rouge">En retard</span></td>
                <td>
                  <button
                    v-if="peutPaiement && c.commande?.statut !== 'ANNULEE'"
                    type="button"
                    class="btn btn-success btn-sm"
                    @click="ouvrirPaiement(c.commande)"
                  >
                    <AppIcon name="wallet" :size="14" /> Encaisser
                  </button>
                  <span v-else style="font-size:12px;color:var(--texte-sec);">—</span>
                </td>
              </tr>
              <tr v-if="loading">
                <td colspan="4" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des créances…</td>
              </tr>
              <tr v-else-if="!sortedCreances.length">
                <td colspan="4" class="text-center" style="color:var(--vert);padding:20px;"><AppIcon name="check-circle" :size="16" /> Aucune créance en attente</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="store" :size="16" /> CA par client (Top 10)</h3><button class="btn btn-ghost btn-sm" @click="exporterTopClients"><AppIcon name="download" :size="14" /> Exporter</button></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyTopClients === 'nom' }" @click="toggleSortTopClients('nom')">Client <AppIcon v-if="sortKeyTopClients === 'nom'" :name="sortDirTopClients === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyTopClients === 'ca' }" @click="toggleSortTopClients('ca')">CA total <AppIcon v-if="sortKeyTopClients === 'ca'" :name="sortDirTopClients === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyTopClients === 'nb' }" @click="toggleSortTopClients('nb')">Nb cmd <AppIcon v-if="sortKeyTopClients === 'nb'" :name="sortDirTopClients === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in sortedTopClients" :key="c.nom">
              <td>{{ c.nom }}</td>
              <td><strong>{{ formatMoney(c.ca) }} FCFA</strong></td>
              <td>{{ c.nb }}</td>
            </tr>
            <tr v-if="loading">
              <td colspan="3" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des données financières…</td>
            </tr>
            <tr v-else-if="!sortedTopClients.length">
              <td colspan="3" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune donnée</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <PaiementModal v-model="paiementOuvert" :commande="commandePaiement" @updated="onPaiementMisAJour" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import PaiementModal from '../../components/commandes/PaiementModal.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutPaiement = computed(() => can(role.value, 'commandes.paiement'));

const paiementOuvert = ref(false);
const commandePaiement = ref(null);

function ouvrirPaiement(commande) {
  if (!commande) return;
  commandePaiement.value = commande;
  paiementOuvert.value = true;
}

function onPaiementMisAJour() {
  charger();
}

const dashboard = ref({});
const synthese = ref([]);
const creances = ref([]);
const topClients = ref([]);
const loading = ref(true);
const erreur = ref('');

const syntheseColumns = {
  mois: (m) => m?.mois,
  ca: (m) => m?.ca,
  achats: (m) => m?.achats,
  benefice: (m) => m?.benefice,
  marge: (m) => m?.marge,
};
const { sortKey: sortKeySynthese, sortDir: sortDirSynthese, toggleSort: toggleSortSynthese, sorted: sortedSynthese } = useTableSort(synthese, syntheseColumns);

const creancesColumns = {
  client: (c) => c?.commande?.clientNom,
  reste: (c) => c?.reste,
  echeance: (c) => c?.commande?.echeance,
};
const { sortKey: sortKeyCreances, sortDir: sortDirCreances, toggleSort: toggleSortCreances, sorted: sortedCreances } = useTableSort(creances, creancesColumns);

const topClientsColumns = {
  nom: (c) => c?.nom,
  ca: (c) => c?.ca,
  nb: (c) => c?.nb,
};
const { sortKey: sortKeyTopClients, sortDir: sortDirTopClients, toggleSort: toggleSortTopClients, sorted: sortedTopClients } = useTableSort(topClients, topClientsColumns);

onMounted(charger);

async function charger() {
  loading.value = true;
  erreur.value = '';
  try {
    const [d, s, c, t] = await Promise.all([
      api.get('/finances/dashboard'),
      api.get('/finances/synthese-mensuelle'),
      api.get('/finances/creances'),
      api.get('/finances/top-clients'),
    ]);
    dashboard.value = d.data || {};
    synthese.value = s.data || [];
    creances.value = c.data || [];
    topClients.value = t.data || [];
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les données financières.';
  }
  finally { loading.value = false; }
}

async function exporterSynthese() {
  exporterLignesCSV('finances-synthese', sortedSynthese.value, ['mois', 'ca', 'achats', 'benefice', 'marge']);
}

async function exporterCreances() {
  exporterLignesCSV('finances-creances', sortedCreances.value.map((c) => ({ ...c, clientNom: c?.commande?.clientNom, echeance: c?.commande?.echeance })), ['clientNom', 'reste', 'echeance', 'retard']);
}

async function exporterTopClients() {
  exporterLignesCSV('finances-top-clients', sortedTopClients.value, ['nom', 'ca', 'nb']);
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
