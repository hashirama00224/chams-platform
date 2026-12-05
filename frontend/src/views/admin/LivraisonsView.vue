<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher une livraison..." v-model="search">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterLivraisons" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button class="btn btn-ghost" @click="loadLivraisons" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
        <button class="btn btn-nouveau" @click="openForm()"><AppIcon name="plus" :size="15" /> Nouvelle tournée</button>
      </div>
    </div>
    <div class="panel">
      <table v-if="!loading">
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
              <button v-if="l.statut !== 'TERMINEE'" class="btn btn-view btn-sm" @click="terminer(l.id)"><AppIcon name="check-circle" :size="15" /> Terminer</button>
            </td>
          </tr>
          <tr v-if="loading">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des livraisons...</td>
          </tr>
          <tr v-else-if="!sortedLivraisons.length">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune livraison enregistrée</td>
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
          <div class="form-grid form-grid-2">
            <div class="form-group"><label>Date *</label><input type="date" v-model="form.date"></div>
            <div class="form-group"><label>Livreur *</label><input type="text" v-model="form.livreur" placeholder="Nom du livreur"></div>
          </div>
          <div class="form-group" style="margin-top:10px;"><label>Commandes à livrer</label>
            <div style="border:1.5px solid var(--gris-bord);border-radius:7px;max-height:180px;overflow-y:auto;padding:8px;">
              <label v-for="c in commandesEnAttente" :key="c.id" style="display:flex;align-items:center;gap:8px;padding:6px;cursor:pointer;font-size:13px;">
                <input type="checkbox" :value="c.id" v-model="form.cmdIds" @change="calcTotal">
                <span><strong>{{ c.num }}</strong> - {{ c.clientNom }} - {{ formatMoney(c.total) }} FCFA</span>
              </label>
              <p v-if="!commandesEnAttente.length" style="color:var(--texte-sec);font-size:13px;padding:8px;">Aucune commande en attente</p>
            </div>
          </div>
          <div class="form-grid form-grid-2" style="margin-top:14px;padding:12px;background:var(--bleu-clair);border-radius:8px;">
            <div class="form-group"><label>Total à encaisser</label><input type="text" :value="formatMoney(form.total) + ' FCFA'" readonly style="font-weight:700;background:white;"></div>
            <div class="form-group"><label>Commission livreur (FCFA)</label><input type="number" v-model="form.commission" min="0"></div>
            <div class="form-group"><label>Frais carburant (FCFA)</label><input type="number" v-model="form.carburant" min="0"></div>
            <div class="form-group"><label>Statut</label>
              <select v-model="form.statut"><option>Planifiée</option><option>En cours</option><option>Terminée</option></select></div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()">Annuler</button>
          <button class="btn btn-nouveau" @click="saveLivraison()"><AppIcon name="save" :size="15" /> Enregistrer</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import api from '../../services/api';
import BasePagination from '../../components/common/BasePagination.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';

const livraisons = ref([]);
const commandes = ref([]);
const loading = ref(true);
const { toast } = useToast();
const showForm = ref(false);
const form = ref({ date: new Date().toISOString().split('T')[0], livreur: '', cmdIds: [], total: 0, commission: 0, carburant: 2000, statut: 'Planifiée' });
const search = ref('');
const page = ref(1);
const perPage = ref(10);

const filteredLivraisons = computed(() => {
  if (!search.value) return livraisons.value;
  const q = search.value.toLowerCase();
  return livraisons.value.filter(l => (l.num || '').toLowerCase().includes(q) || (l.livreur || '').toLowerCase().includes(q) || (l.statut || '').toLowerCase().includes(q));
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

const commandesEnAttente = computed(() => commandes.value.filter(c => c.statut !== 'LIVREE' && c.statut !== 'ANNULEE'));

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
  finally { loading.value = false; }
});

function openForm() {
  form.value = { date: new Date().toISOString().split('T')[0], livreur: '', cmdIds: [], total: 0, commission: 0, carburant: 2000, statut: 'Planifiée' };
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
}

function calcTotal() {
  const selected = commandes.value.filter(c => form.value.cmdIds.includes(c.id));
  form.value.total = selected.reduce((s, c) => s + (c.total || 0), 0);
  form.value.commission = selected.length * 750;
}

async function saveLivraison() {
  if (!form.value.date || !form.value.livreur) {
    toast({ type: 'warning', message: 'Date et livreur obligatoires.' });
    return;
  }
  try {
    await api.post('/livraisons', {
      date: form.value.date,
      livreur: form.value.livreur,
      cmdIds: form.value.cmdIds,
      total: form.value.total,
      commission: form.value.commission,
      carburant: form.value.carburant,
      statut: form.value.statut,
    });
    closeForm();
    const { data } = await api.get('/livraisons?limit=100');
    livraisons.value = data.data || [];
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

async function terminer(id) {
  try {
    await api.patch(`/livraisons/${id}/terminer`);
    const { data } = await api.get('/livraisons?limit=100');
    livraisons.value = data.data || [];
  } catch (err) { console.error(err); }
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
