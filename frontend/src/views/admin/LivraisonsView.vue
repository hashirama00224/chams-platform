<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher une livraison..." v-model="search">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterLivraisons" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button class="btn btn-ghost" @click="loadLivraisons" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
        <button v-if="peutCreer" class="btn btn-nouveau" @click="openForm()"><AppIcon name="plus" :size="15" /> Nouvelle tournée</button>
      </div>
    </div>
    <div class="panel">
      <TableSkeleton v-if="loading" :rows="5" :cols="5" label="Chargement des livraisons…" />
      <table v-else v-mobile-cards="['Date', 'Statut']">
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'num' }" @click="toggleSort('num')">N° <AppIcon v-if="sortKey === 'num'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'total' }" @click="toggleSort('total')">Total <AppIcon v-if="sortKey === 'total'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'commission' }" @click="toggleSort('commission')">Commission <AppIcon v-if="sortKey === 'commission'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'statut' }" @click="toggleSort('statut')">Statut <AppIcon v-if="sortKey === 'statut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in pagedLivraisons" :key="l.id">
            <td><strong>{{ l.num }}</strong></td>
            <td>{{ formatDate(l.date) }}</td>
            <td>{{ formatMoney(l.total) }} FCFA</td>
            <td>{{ formatMoney(l.commission) }} FCFA</td>
            <td><span class="badge" :class="statutBadge(l.statut)">{{ l.statut }}</span></td>
            <td class="gap-8">
              <button v-if="statutLivraisonTerminable(l.statut) && peutTerminer" class="btn btn-view btn-sm" :disabled="saving" @click="terminer(l.id)"><AppIcon name="check-circle" :size="15" /> Terminer</button>
            </td>
          </tr>
          <tr v-if="!sortedLivraisons.length">
            <td colspan="6">
              <BaseEmptyState
                compact
                :icon="search ? 'search' : 'truck'"
                :title="search ? 'Aucune livraison trouvée' : 'Aucune livraison enregistrée'"
                :text="search ? 'Aucun résultat pour « ' + search + ' ». Essayez un autre numéro, livreur ou statut.' : 'Planifiez une tournée pour regrouper les commandes à livrer.'"
              >
                <button v-if="search" type="button" class="btn btn-ghost btn-sm" @click="search = ''">
                  <AppIcon name="x" :size="14" /> Effacer la recherche
                </button>
                <button v-else-if="peutCreer" type="button" class="btn btn-nouveau btn-sm" @click="openForm()">
                  <AppIcon name="plus" :size="14" /> Nouvelle tournée
                </button>
              </BaseEmptyState>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!loading" class="panel-foot">
        <BasePagination v-if="totalLivraisons > 0" :page="page" :total="totalLivraisons" :totalPages="totalPages" @update:page="page = $event" />
      </div>
    </div>

    <!-- Modal livraison -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head"><h3><AppIcon name="truck" :size="15" /> Nouvelle tournée</h3><button class="close-btn" aria-label="Fermer" @click="closeForm()"><AppIcon name="x" :size="18" /></button></div>
        <div class="modal-body">
          <div v-if="formError" class="alert alert-rouge" style="margin-bottom:14px;"><AppIcon name="alert-triangle" :size="16" /> {{ formError }}</div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">1</span> Informations de la tournée</div>
            <div class="form-grid form-grid-2">
              <div class="form-group" :class="{ 'has-error': fieldErrors.date }">
                <label>Date *</label>
                <input type="date" v-model="form.date" :aria-invalid="fieldErrors.date ? 'true' : 'false'" @input="fieldErrors.date = ''">
                <span v-if="fieldErrors.date" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.date }}</span>
              </div>
              <div class="form-group">
                <label>Livreur</label>
                <select v-model="form.livreurId">
                  <option value="">Non assigné</option>
                  <option v-for="u in livreurs" :key="u.id" :value="u.id">{{ u.prenom }} {{ u.nom }}</option>
                </select>
                <span v-if="!livreurs.length" style="font-size:11px;color:var(--texte-sec);">
                  Créez un utilisateur avec le rôle « Livreur » pour l'assigner à une tournée.
                </span>
              </div>
            </div>
          </div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">2</span> Commandes à livrer</div>
            <div class="commandes-pick-list" :class="{ 'has-error': fieldErrors.cmdIds }">
              <label v-for="c in commandesEnAttente" :key="c.id" class="commandes-pick-item">
                <input type="checkbox" :value="c.id" v-model="form.cmdIds" @change="onSelectionCommande">
                <span><strong>{{ c.num }}</strong> - {{ c.clientNom }} - {{ formatMoney(c.total) }} FCFA</span>
              </label>
              <p v-if="!commandesEnAttente.length" class="commandes-pick-empty">Aucune commande à livrer pour le moment (les commandes annulées, livrées, en brouillon ou déjà dans une tournée active sont masquées).</p>
            </div>
            <span v-if="fieldErrors.cmdIds" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.cmdIds }}</span>
          </div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">3</span> Encaissement & frais</div>
            <div class="form-grid form-grid-2">
              <div class="form-group"><label>Total à encaisser</label><input type="text" :value="formatMoney(form.total) + ' FCFA'" readonly style="font-weight:700;"></div>
              <div class="form-group"><label>Commission livreur (FCFA)</label><input type="number" v-model="form.commission" min="0"></div>
              <div class="form-group"><label>Frais carburant (FCFA)</label><input type="number" v-model="form.carburant" min="0"></div>
              <div class="form-group"><label>Statut</label>
                <select v-model="form.statut"><option value="PLANIFIEE">Planifiée</option><option value="EN_COURS">En cours</option></select></div>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()" :disabled="saving">Annuler</button>
          <button class="btn btn-nouveau" @click="saveLivraison()" :disabled="saving">
            <AppIcon :name="saving ? 'clock' : 'save'" :size="15" />
            {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import api from '../../services/api';
import BasePagination from '../../components/common/BasePagination.vue';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { statutEligibleLivraison, statutLivraisonTerminable } from '../../utils/statuts';
import { useToast } from '../../composables/useToast';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutCreer = computed(() => can(role.value, 'livraisons.create'));
const peutTerminer = computed(() => can(role.value, 'livraisons.terminer'));

const livraisons = ref([]);
const commandes = ref([]);
const livreurs = ref([]);
const loading = ref(true);
const { toast } = useToast();
const showForm = ref(false);
const saving = ref(false);
const formError = ref('');
const fieldErrors = ref({});
const form = ref({ date: new Date().toISOString().split('T')[0], livreurId: '', cmdIds: [], total: 0, commission: 0, carburant: 2000, statut: 'PLANIFIEE' });
const search = ref('');
const page = ref(1);
const perPage = ref(10);

const filteredLivraisons = computed(() => {
  if (!search.value) return livraisons.value;
  const q = search.value.toLowerCase();
  return livraisons.value.filter(l => {
    const nomLivreur = `${l.livreur?.prenom || ''} ${l.livreur?.nom || ''}`.toLowerCase();
    return (l.num || '').toLowerCase().includes(q) || nomLivreur.includes(q) || (l.statut || '').toLowerCase().includes(q);
  });
});

const livraisonColumns = {
  num: (l) => l?.num,
  date: (l) => l?.date,
  total: (l) => l?.total,
  commission: (l) => l?.commission,
  statut: (l) => l?.statut,
};
const { sortKey, sortDir, toggleSort, sorted: sortedLivraisons } = useTableSort(filteredLivraisons, livraisonColumns);

const pagedLivraisons = computed(() => sortedLivraisons.value.slice((page.value - 1) * perPage.value, page.value * perPage.value));
const totalLivraisons = computed(() => sortedLivraisons.value.length);
const totalPages = computed(() => Math.max(1, Math.ceil(totalLivraisons.value / perPage.value)));

watch(() => search.value, () => { page.value = 1; });

async function exporterLivraisons() {
  exporterLignesCSV('livraisons', sortedLivraisons.value, ['id', 'num', 'date', 'total', 'commission', 'statut']);
}

async function loadLivraisons() {
  loading.value = true;
  try {
    const { data } = await api.get('/livraisons?limit=100');
    livraisons.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
}

// Commandes déjà rattachées à une tournée encore active : le serveur refuserait
// de les mettre dans une seconde tournée, on ne les propose donc pas.
const commandesEnTourneeActive = computed(() => {
  const ids = new Set();
  for (const l of livraisons.value) {
    if (statutLivraisonTerminable(l.statut)) {
      for (const id of l.cmdIds || []) ids.add(id);
    }
  }
  return ids;
});

const commandesEnAttente = computed(() =>
  commandes.value.filter(
    (c) => statutEligibleLivraison(c.statut) && !commandesEnTourneeActive.value.has(c.id),
  ),
);

async function rechargerListes() {
  const [l, c] = await Promise.all([
    api.get('/livraisons?limit=100'),
    api.get('/commandes?limit=100'),
  ]);
  livraisons.value = l.data.data || [];
  commandes.value = c.data.data || [];
}

onMounted(async () => {
  loading.value = true;
  try {
    const [l, c] = await Promise.all([
      api.get('/livraisons?limit=100'),
      api.get('/commandes?limit=100'),
    ]);
    livraisons.value = l.data.data || [];
    commandes.value = c.data.data || [];
  } catch (err) { console.error(err); }
  try {
    const { data } = await api.get('/utilisateurs/livreurs');
    livreurs.value = Array.isArray(data) ? data.filter((u) => u.actif !== false) : [];
  } catch (err) { console.error(err); livreurs.value = []; }
  finally { loading.value = false; }
});

function openForm() {
  formError.value = '';
  fieldErrors.value = {};
  form.value = { date: new Date().toISOString().split('T')[0], livreurId: '', cmdIds: [], total: 0, commission: 0, carburant: 2000, statut: 'PLANIFIEE' };
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
  formError.value = '';
  fieldErrors.value = {};
}

function calcTotal() {
  const selected = commandes.value.filter(c => form.value.cmdIds.includes(c.id));
  form.value.total = selected.reduce((s, c) => s + (c.total || 0), 0);
  form.value.commission = selected.length * 750;
}

function onSelectionCommande() {
  if (fieldErrors.value.cmdIds) fieldErrors.value = { ...fieldErrors.value, cmdIds: '' };
  calcTotal();
}

async function saveLivraison() {
  if (saving.value) return;
  formError.value = '';
  const errors = {};
  if (!form.value.date) errors.date = 'Choisissez une date.';
  if (!form.value.cmdIds.length) errors.cmdIds = 'Sélectionnez au moins une commande à livrer.';
  fieldErrors.value = errors;
  if (Object.keys(errors).length) {
    formError.value = 'Veuillez corriger les champs signalés ci-dessous.';
    return;
  }
  saving.value = true;
  try {
    await api.post('/livraisons', {
      date: form.value.date,
      livreurId: form.value.livreurId || null,
      cmdIds: form.value.cmdIds,
      total: form.value.total,
      commission: form.value.commission,
      carburant: form.value.carburant,
      statut: form.value.statut,
    });
    closeForm();
    await rechargerListes();
    toast({ type: 'success', message: 'Tournée créée : les commandes sont passées en « Expédiée ».' });
  } catch (err) {
    console.error(err);
    formError.value = err.response?.data?.message || 'Erreur lors de l’enregistrement de la tournée.';
  } finally {
    saving.value = false;
  }
}

async function terminer(id) {
  if (saving.value) return;
  saving.value = true;
  try {
    await api.patch(`/livraisons/${id}/terminer`);
    await rechargerListes();
    toast({ type: 'success', message: 'Tournée terminée : les commandes ont été livrées.' });
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: err.response?.data?.message || 'Impossible de terminer cette tournée.' });
  } finally {
    saving.value = false;
  }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
function statutBadge(s) {
  const map = { 'PLANIFIEE': 'badge-or', 'EN_COURS': 'badge-bleu', 'TERMINEE': 'badge-vert', 'ANNULEE': 'badge-rouge' };
  return map[s] || 'badge-gris';
}
</script>
