<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher un point de vente..." v-model="search" aria-label="Rechercher un point de vente">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterClients" :disabled="loading || !clients.length"><AppIcon name="download" :size="15" /> Exporter</button>
        <button v-if="peutCreer" class="btn btn-nouveau" @click="openForm()"><AppIcon name="plus" :size="15" /> Nouveau point de vente</button>
      </div>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="loadClients">Réessayer</button>
    </div>

    <div class="panel">
      <TableSkeleton v-if="loading" :rows="6" :cols="5" label="Chargement des points de vente…" />
      <table v-else id="tbl-clients" v-mobile-cards="['Type', 'Contact', 'CA total']">
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'nom' }" @click="toggleSort('nom')">Nom <AppIcon v-if="sortKey === 'nom'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'type' }" @click="toggleSort('type')">Type <AppIcon v-if="sortKey === 'type'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'quartier' }" @click="toggleSort('quartier')">Quartier <AppIcon v-if="sortKey === 'quartier'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Contact</th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'caTotal' }" @click="toggleSort('caTotal')">CA total <AppIcon v-if="sortKey === 'caTotal'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'lastPurchase' }" @click="toggleSort('lastPurchase')">Dernier achat <AppIcon v-if="sortKey === 'lastPurchase'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in clients" :key="c.id">
            <td><strong>{{ c.nom }}</strong></td>
            <td><span class="badge badge-bleu">{{ c.type }}</span></td>
            <td>{{ c.quartier || '' }} {{ c.commune ? '- ' + c.commune : '' }}</td>
            <td>{{ c.tel || '—' }}</td>
            <td><strong>{{ formatMoney(c.caTotal) }} FCFA</strong></td>
            <td>{{ c.lastPurchase ? formatDate(c.lastPurchase) : '—' }}</td>
            <td class="gap-8">
              <template v-if="peutModifier || peutSupprimer">
                <button v-if="peutModifier" class="btn btn-edit btn-sm" @click="editClient(c)"><AppIcon name="pencil" :size="15" /> Modifier</button>
                <button v-if="peutSupprimer" class="btn btn-delete btn-sm" @click="deleteClient(c.id)"><AppIcon name="trash" :size="15" /> Supprimer</button>
              </template>
              <span v-else style="font-size:12px;color:var(--texte-sec);">Lecture seule</span>
            </td>
          </tr>
          <tr v-if="!clients.length">
            <td colspan="7">
              <BaseEmptyState
                compact
                :icon="rechercheActive ? 'search' : 'store'"
                :title="rechercheActive ? 'Aucun point de vente trouvé' : 'Aucun point de vente enregistré'"
                :text="rechercheActive ? 'Aucun résultat pour « ' + termeRecherche + ' ». Essayez un autre nom, type ou quartier.' : 'Créez votre premier point de vente pour commencer.'"
              >
                <button v-if="rechercheActive" type="button" class="btn btn-ghost btn-sm" @click="search = ''">
                  <AppIcon name="x" :size="14" /> Effacer la recherche
                </button>
                <button v-else-if="peutCreer" type="button" class="btn btn-nouveau btn-sm" @click="openForm()">
                  <AppIcon name="plus" :size="14" /> Nouveau point de vente
                </button>
              </BaseEmptyState>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!loading" class="panel-foot">
        <BasePagination v-if="total > 0" :page="page" :total="total" :totalPages="totalPages" :perPage="perPage" @update:page="page = $event" />
      </div>
    </div>

    <!-- Modal -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head"><h3><AppIcon :name="editing ? 'pencil' : 'store'" :size="16" /> {{ editing ? 'Modifier' : 'Nouveau point de vente' }}</h3><button class="close-btn" aria-label="Fermer" @click="closeForm()"><AppIcon name="x" :size="18" /></button></div>
        <div class="modal-body">
          <div v-if="formError" class="alert alert-rouge" style="margin-bottom:14px;"><AppIcon name="alert-triangle" :size="16" /> {{ formError }}</div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">1</span> Coordonnées</div>
            <div class="form-grid form-grid-2">
              <div class="form-group" :class="{ 'has-error': fieldErrors.nom }">
                <label>Nom *</label>
                <input type="text" v-model="form.nom" placeholder="Ex: Pharmacie Cocody Centre" :aria-invalid="fieldErrors.nom ? 'true' : 'false'" @input="fieldErrors.nom = ''">
                <span v-if="fieldErrors.nom" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.nom }}</span>
              </div>
              <div class="form-group"><label>Type *</label>
                <select v-model="form.type"><option>Pharmacie</option><option>Salon de coiffure</option><option>Superette</option><option>Clinique</option><option>Grossiste</option><option>Particulier</option><option>Autre</option></select></div>
              <div class="form-group"><label>Contact (WhatsApp)</label><input type="tel" v-model="form.tel" placeholder="+225 07..."></div>
              <div class="form-group"><label>Responsable</label><input type="text" v-model="form.responsable" placeholder="Nom du responsable"></div>
            </div>
          </div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">2</span> Localisation</div>
            <div class="form-grid form-grid-2">
              <div class="form-group"><label>Quartier</label><input type="text" v-model="form.quartier" placeholder="Ex: Cocody Riviera"></div>
              <div class="form-group"><label>Commune</label>
                <select v-model="form.commune"><option>Cocody</option><option>Plateau</option><option>Yopougon</option><option>Marcory</option><option>Treichville</option><option>Adjamé</option><option>Abobo</option><option>Koumassi</option><option>Port-Bouet</option><option>Autre</option></select></div>
              <div class="form-group" style="grid-column:1/-1;"><label>Adresse complète</label><textarea v-model="form.adresse" placeholder="Adresse détaillée..."></textarea></div>
            </div>
          </div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">3</span> Notes / Mémos</div>
            <div class="form-group"><label>Notes internes</label><textarea v-model="form.notes" placeholder="Ex: Préfère être contacté le matin." style="border-color:var(--or);"></textarea></div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()" :disabled="saving">Annuler</button>
          <button class="btn btn-nouveau" @click="saveClient()" :disabled="saving">
            <AppIcon :name="saving ? 'clock' : 'save'" :size="15" />
            {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, onBeforeUnmount } from 'vue';
import api from '../../services/api';
import BasePagination from '../../components/common/BasePagination.vue';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutCreer = computed(() => can(role.value, 'clients.create'));
const peutModifier = computed(() => can(role.value, 'clients.edit'));
const peutSupprimer = computed(() => can(role.value, 'clients.delete'));

const clients = ref([]);
const loading = ref(true);
const erreur = ref('');
const showForm = ref(false);
const editing = ref(null);
const search = ref('');
const page = ref(1);
const perPage = 10;
const total = ref(0);
const sortKey = ref('nom');
const sortDir = ref('asc');
const form = ref({ nom: '', type: 'Pharmacie', quartier: '', commune: 'Cocody', tel: '', responsable: '', adresse: '', notes: '' });
const saving = ref(false);
const formError = ref('');
const fieldErrors = ref({});
const { toast } = useToast();
const { confirm } = useConfirm();

const termeRecherche = computed(() => search.value.trim());
const rechercheActive = computed(() => termeRecherche.value.length > 0);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / perPage)));

let searchTimer = null;
let requeteId = 0;

function rechargerDepuisPage1() {
  if (page.value !== 1) page.value = 1;
  else loadClients();
}

function toggleSort(col) {
  if (sortKey.value === col) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = col;
    sortDir.value = 'asc';
  }
  rechargerDepuisPage1();
}

async function exporterClients() {
  exporterLignesCSV('clients', clients.value, ['id', 'nom', 'type', 'quartier', 'commune', 'caTotal', 'lastPurchase']);
}

onMounted(loadClients);

async function loadClients() {
  const id = ++requeteId;
  loading.value = true;
  erreur.value = '';
  try {
    const params = { page: page.value, limit: perPage, sort: sortKey.value, order: sortDir.value };
    const q = termeRecherche.value;
    if (q) params.search = q;
    const { data } = await api.get('/clients', { params });
    if (id !== requeteId) return;
    clients.value = data.data || [];
    total.value = data.meta?.total || 0;
  } catch (err) {
    if (id !== requeteId) return;
    clients.value = [];
    total.value = 0;
    erreur.value = err.response?.data?.message || 'Impossible de charger les points de vente. Vérifiez votre connexion et réessayez.';
  } finally {
    if (id === requeteId) loading.value = false;
  }
}

watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => rechargerDepuisPage1(), 300);
});

watch(page, () => loadClients());

onBeforeUnmount(() => {
  clearTimeout(searchTimer);
  requeteId += 1;
});

function openForm() {
  editing.value = null;
  formError.value = '';
  fieldErrors.value = {};
  form.value = { nom: '', type: 'Pharmacie', quartier: '', commune: 'Cocody', tel: '', responsable: '', adresse: '', notes: '' };
  showForm.value = true;
}

function editClient(c) {
  editing.value = c.id;
  formError.value = '';
  fieldErrors.value = {};
  form.value = { ...c };
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
  editing.value = null;
  formError.value = '';
  fieldErrors.value = {};
}

async function saveClient() {
  if (saving.value) return;
  formError.value = '';
  const errors = {};
  if (!String(form.value.nom || '').trim()) errors.nom = 'Indiquez le nom du point de vente.';
  fieldErrors.value = errors;
  if (Object.keys(errors).length) {
    formError.value = 'Veuillez corriger les champs signalés ci-dessous.';
    return;
  }
  saving.value = true;
  try {
    const payload = {
      nom: String(form.value.nom || '').trim(),
      type: form.value.type || 'Autre',
      quartier: form.value.quartier || '',
      commune: form.value.commune || '',
      tel: form.value.tel || '',
      responsable: form.value.responsable || '',
      adresse: form.value.adresse || '',
      notes: form.value.notes || '',
    };
    if (editing.value) {
      await api.patch(`/clients/${editing.value}`, payload);
    } else {
      await api.post('/clients', payload);
    }
    closeForm();
    loadClients();
  } catch (err) {
    console.error(err);
    formError.value = err.response?.data?.message || 'Erreur lors de l’enregistrement.';
  } finally {
    saving.value = false;
  }
}

async function deleteClient(id) {
  const ok = await confirm({ message: 'Supprimer ce point de vente ?', danger: true });
  if (!ok) return;
  try {
    await api.delete(`/clients/${id}`);
    if (clients.value.length === 1 && page.value > 1) page.value -= 1;
    else loadClients();
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
