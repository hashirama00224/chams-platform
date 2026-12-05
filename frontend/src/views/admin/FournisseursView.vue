<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher un fournisseur..." v-model="search" @input="filterFournisseurs">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterFournisseurs" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button class="btn btn-nouveau" @click="openForm()"><AppIcon name="plus" :size="15" /> Nouveau fournisseur</button>
      </div>
    </div>
    <div class="panel">
      <table>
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
              <button class="btn btn-edit btn-sm" @click="editFournisseur(f)"><AppIcon name="pencil" :size="15" /> Modifier</button>
              <button class="btn btn-delete btn-sm" @click="deleteFournisseur(f.id)"><AppIcon name="trash" :size="15" /> Supprimer</button>
            </td>
          </tr>
          <tr v-if="loading">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des fournisseurs...</td>
          </tr>
          <tr v-else-if="!sortedFournisseurs.length">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun fournisseur enregistré</td>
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
          <div class="form-grid form-grid-2">
            <div class="form-group"><label>Nom *</label><input type="text" v-model="form.nom" placeholder="Ex: Grossiste CI"></div>
            <div class="form-group"><label>Contact</label><input type="text" v-model="form.contact" placeholder="Nom du contact"></div>
            <div class="form-group"><label>Téléphone</label><input type="tel" v-model="form.tel" placeholder="+225 07..."></div>
            <div class="form-group"><label>Email</label><input type="email" v-model="form.email" placeholder="email@fournisseur.ci"></div>
            <div class="form-group"><label>Adresse</label><input type="text" v-model="form.adresse" placeholder="Adresse"></div>
            <div class="form-group"><label>Délai livraison (jours)</label><input type="number" v-model="form.delaiLivraison" placeholder="7"></div>
            <div class="form-group" style="grid-column:1/-1;"><label>Conditions de paiement</label><textarea v-model="form.conditionsPaiement" placeholder="Ex: 30 jours net"></textarea></div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()">Annuler</button>
          <button class="btn btn-nouveau" @click="saveFournisseur()"><AppIcon name="save" :size="15" /> Enregistrer</button>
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
  form.value = { nom: '', contact: '', tel: '', email: '', adresse: '', delaiLivraison: '', conditionsPaiement: '' };
  showForm.value = true;
}

function editFournisseur(f) {
  editing.value = f.id;
  form.value = { ...f };
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
  editing.value = null;
}

async function saveFournisseur() {
  try {
    const data = { ...form.value, delaiLivraison: parseInt(form.value.delaiLivraison) || null };
    if (editing.value) {
      await api.patch(`/fournisseurs/${editing.value}`, data);
    } else {
      await api.post('/fournisseurs', data);
    }
    closeForm();
    loadFournisseurs();
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

async function deleteFournisseur(id) {
  const ok = await confirm({ message: 'Supprimer ce fournisseur ?', danger: true });
  if (!ok) return;
  try { await api.delete(`/fournisseurs/${id}`); loadFournisseurs(); } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

function filterFournisseurs() { page.value = 1; }

</script>
