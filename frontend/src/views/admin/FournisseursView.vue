<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher un fournisseur..." v-model="search" @input="filterFournisseurs">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterFournisseurs" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button v-if="peutCreer" class="btn btn-nouveau" @click="openForm()"><AppIcon name="plus" :size="15" /> Nouveau fournisseur</button>
      </div>
    </div>
    <div class="panel">
      <TableSkeleton v-if="loading" :rows="5" :cols="5" label="Chargement des fournisseurs…" />
      <table v-else v-mobile-cards="['Contact', 'Téléphone']">
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'nom' }" @click="toggleSort('nom')">Nom <AppIcon v-if="sortKey === 'nom'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'contact' }" @click="toggleSort('contact')">Contact <AppIcon v-if="sortKey === 'contact'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'tel' }" @click="toggleSort('tel')">Téléphone <AppIcon v-if="sortKey === 'tel'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'email' }" @click="toggleSort('email')">Email <AppIcon v-if="sortKey === 'email'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'delaiLivraison' }" @click="toggleSort('delaiLivraison')">Délai livraison <AppIcon v-if="sortKey === 'delaiLivraison'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in pagedFournisseurs" :key="f.id">
            <td><strong>{{ f.nom }}</strong></td>
            <td>{{ f.contact || '—' }}</td>
            <td>{{ f.tel || '—' }}</td>
            <td>{{ f.email || '—' }}</td>
            <td>{{ f.delaiLivraison ? f.delaiLivraison + ' j' : '—' }}</td>
            <td class="gap-8">
              <template v-if="peutModifier || peutSupprimer">
                <button v-if="peutModifier" class="btn btn-edit btn-sm" @click="editFournisseur(f)"><AppIcon name="pencil" :size="15" /> Modifier</button>
                <button v-if="peutSupprimer" class="btn btn-delete btn-sm" @click="deleteFournisseur(f.id)"><AppIcon name="trash" :size="15" /> Supprimer</button>
              </template>
              <span v-else style="font-size:12px;color:var(--texte-sec);">Lecture seule</span>
            </td>
          </tr>
          <tr v-if="!sortedFournisseurs.length">
            <td colspan="6">
              <BaseEmptyState
                compact
                :icon="search ? 'search' : 'factory'"
                :title="search ? 'Aucun fournisseur trouvé' : 'Aucun fournisseur enregistré'"
                :text="search ? 'Aucun résultat pour « ' + search + ' ». Essayez un autre nom ou contact.' : 'Ajoutez vos fournisseurs pour suivre les achats et les délais de livraison.'"
              >
                <button v-if="search" type="button" class="btn btn-ghost btn-sm" @click="search = ''">
                  <AppIcon name="x" :size="14" /> Effacer la recherche
                </button>
                <button v-else-if="peutCreer" type="button" class="btn btn-nouveau btn-sm" @click="openForm()">
                  <AppIcon name="plus" :size="14" /> Nouveau fournisseur
                </button>
              </BaseEmptyState>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!loading" class="panel-foot">
        <BasePagination v-if="totalFournisseurs > 0" :page="page" :total="totalFournisseurs" :totalPages="totalPages" @update:page="page = $event" />
      </div>
    </div>

    <!-- Modal -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head"><h3><AppIcon :name="editing ? 'pencil' : 'factory'" :size="16" /> {{ editing ? 'Modifier' : 'Nouveau' }} fournisseur</h3><button class="close-btn" aria-label="Fermer" @click="closeForm()"><AppIcon name="x" :size="18" /></button></div>
        <div class="modal-body">
          <div v-if="formError" class="alert alert-rouge" style="margin-bottom:14px;"><AppIcon name="alert-triangle" :size="16" /> {{ formError }}</div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">1</span> Identité & contact</div>
            <div class="form-grid form-grid-2">
              <div class="form-group" :class="{ 'has-error': fieldErrors.nom }">
                <label>Nom *</label>
                <input type="text" v-model="form.nom" placeholder="Ex: Grossiste CI" :aria-invalid="fieldErrors.nom ? 'true' : 'false'" @input="fieldErrors.nom = ''">
                <span v-if="fieldErrors.nom" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.nom }}</span>
              </div>
              <div class="form-group"><label>Contact</label><input type="text" v-model="form.contact" placeholder="Nom du contact"></div>
              <div class="form-group"><label>Téléphone</label><input type="tel" v-model="form.tel" placeholder="+225 07..."></div>
              <div class="form-group" :class="{ 'has-error': fieldErrors.email }">
                <label>Email</label>
                <input type="email" v-model="form.email" placeholder="email@fournisseur.ci" :aria-invalid="fieldErrors.email ? 'true' : 'false'" @input="fieldErrors.email = ''">
                <span v-if="fieldErrors.email" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.email }}</span>
              </div>
              <div class="form-group" style="grid-column:1/-1;"><label>Adresse</label><input type="text" v-model="form.adresse" placeholder="Adresse"></div>
            </div>
          </div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">2</span> Livraison & paiement</div>
            <div class="form-grid form-grid-2">
              <div class="form-group"><label>Délai livraison (jours)</label><input type="number" v-model="form.delaiLivraison" placeholder="7" min="0"></div>
              <div class="form-group" style="grid-column:1/-1;"><label>Conditions de paiement</label><textarea v-model="form.conditionsPaiement" placeholder="Ex: 30 jours net"></textarea></div>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()" :disabled="saving">Annuler</button>
          <button class="btn btn-nouveau" @click="saveFournisseur()" :disabled="saving">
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
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutCreer = computed(() => can(role.value, 'fournisseurs.create'));
const peutModifier = computed(() => can(role.value, 'fournisseurs.edit'));
const peutSupprimer = computed(() => can(role.value, 'fournisseurs.delete'));

const fournisseurs = ref([]);
const loading = ref(true);
const { toast } = useToast();
const { confirm } = useConfirm();
const showForm = ref(false);
const editing = ref(null);
const search = ref('');
const page = ref(1);
const perPage = ref(10);
const form = ref({ nom: '', contact: '', tel: '', email: '', adresse: '', delaiLivraison: '', conditionsPaiement: '' });
const saving = ref(false);
const formError = ref('');
const fieldErrors = ref({});

const filteredFournisseurs = computed(() => {
  if (!search.value) return fournisseurs.value;
  const q = search.value.toLowerCase();
  return fournisseurs.value.filter(f => (f.nom || '').toLowerCase().includes(q) || (f.contact || '').toLowerCase().includes(q) || (f.tel || '').toLowerCase().includes(q));
});

const fournisseurColumns = {
  nom: (f) => f?.nom,
  contact: (f) => f?.contact,
  tel: (f) => f?.tel,
  email: (f) => f?.email,
  delaiLivraison: (f) => f?.delaiLivraison,
};
const { sortKey, sortDir, toggleSort, sorted: sortedFournisseurs } = useTableSort(filteredFournisseurs, fournisseurColumns);

const pagedFournisseurs = computed(() => sortedFournisseurs.value.slice((page.value - 1) * perPage.value, page.value * perPage.value));
const totalFournisseurs = computed(() => sortedFournisseurs.value.length);
const totalPages = computed(() => Math.max(1, Math.ceil(totalFournisseurs.value / perPage.value)));

watch(() => search.value, () => { page.value = 1; });

async function exporterFournisseurs() {
  exporterLignesCSV('fournisseurs', sortedFournisseurs.value, ['id', 'nom', 'contact', 'tel', 'email', 'delaiLivraison']);
}

onMounted(loadFournisseurs);

async function loadFournisseurs() {
  loading.value = true;
  try {
    const { data } = await api.get('/fournisseurs?limit=100');
    fournisseurs.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
}

function openForm() {
  editing.value = null;
  formError.value = '';
  fieldErrors.value = {};
  form.value = { nom: '', contact: '', tel: '', email: '', adresse: '', delaiLivraison: '', conditionsPaiement: '' };
  showForm.value = true;
}

function editFournisseur(f) {
  editing.value = f.id;
  formError.value = '';
  fieldErrors.value = {};
  form.value = { ...f };
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
  editing.value = null;
  formError.value = '';
  fieldErrors.value = {};
}

async function saveFournisseur() {
  if (saving.value) return;
  formError.value = '';
  const errors = {};
  if (!String(form.value.nom || '').trim()) errors.nom = 'Indiquez le nom du fournisseur.';
  if (form.value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.value.email))) {
    errors.email = 'Saisissez une adresse email valide.';
  }
  fieldErrors.value = errors;
  if (Object.keys(errors).length) {
    formError.value = 'Veuillez corriger les champs signalés ci-dessous.';
    return;
  }
  saving.value = true;
  try {
    const delai = form.value.delaiLivraison;
    const data = {
      nom: String(form.value.nom || '').trim(),
      contact: form.value.contact || '',
      tel: form.value.tel || '',
      email: form.value.email || '',
      adresse: form.value.adresse || '',
      conditionsPaiement: form.value.conditionsPaiement || '',
      delaiLivraison: delai === '' || delai === null || delai === undefined ? null : parseInt(delai, 10),
    };
    if (editing.value) {
      await api.patch(`/fournisseurs/${editing.value}`, data);
    } else {
      await api.post('/fournisseurs', data);
    }
    closeForm();
    loadFournisseurs();
  } catch (err) {
    console.error(err);
    formError.value = err.response?.data?.message || 'Erreur lors de l’enregistrement.';
  } finally {
    saving.value = false;
  }
}

async function deleteFournisseur(id) {
  const ok = await confirm({ message: 'Supprimer ce fournisseur ?', danger: true });
  if (!ok) return;
  try { await api.delete(`/fournisseurs/${id}`); loadFournisseurs(); } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

function filterFournisseurs() { page.value = 1; }

</script>
