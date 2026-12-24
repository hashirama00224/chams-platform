<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <h2 class="section-title" style="margin:0;"><AppIcon name="book" :size="20" /> Écritures comptables</h2>
      <div class="gap-8">
        <button class="btn btn-ghost" @click="exporterEcritures" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button v-if="peutGerer" class="btn btn-nouveau" @click="openForm()"><AppIcon name="plus" :size="15" /> Nouvelle écriture</button>
      </div>
    </div>

    <!-- Filtres -->
    <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;">
      <select v-model="filtreJournal" @change="loadEcritures" aria-label="Filtrer par journal" style="padding:8px 12px;border:1.5px solid var(--gris-bord);border-radius:7px;font-size:13px;">
        <option value="">Tous les journaux</option>
        <option value="VTE">VTE - Ventes</option>
        <option value="ACH">ACH - Achats</option>
        <option value="CAI">CAI - Caisse</option>
        <option value="BAN">BAN - Banque</option>
        <option value="OD">OD - Opérations diverses</option>
      </select>
      <input class="search-bar" placeholder="Compte..." v-model="filtreCompte" @input="loadEcritures">
    </div>

    <div class="panel">
      <table>
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'journal' }" @click="toggleSort('journal')">Journal <AppIcon v-if="sortKey === 'journal'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'compte' }" @click="toggleSort('compte')">Compte <AppIcon v-if="sortKey === 'compte'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'libelle' }" @click="toggleSort('libelle')">Libellé <AppIcon v-if="sortKey === 'libelle'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'debit' }" @click="toggleSort('debit')">Débit <AppIcon v-if="sortKey === 'debit'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'credit' }" @click="toggleSort('credit')">Crédit <AppIcon v-if="sortKey === 'credit'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'statut' }" @click="toggleSort('statut')">Statut <AppIcon v-if="sortKey === 'statut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in sortedEcritures" :key="e.id">
            <td>{{ formatDate(e.date) }}</td>
            <td><span class="badge badge-bleu">{{ e.journal }}</span></td>
            <td><strong>{{ e.compte }}</strong></td>
            <td style="font-size:12px;">{{ e.libelle }}</td>
            <td style="color:var(--bleu-fonce);font-weight:600;">{{ e.debit > 0 ? formatMoney(e.debit) : '—' }}</td>
            <td style="color:var(--c-text);font-weight:600;">{{ e.credit > 0 ? formatMoney(e.credit) : '-' }}</td>
            <td>
              <span class="badge" :class="e.validee ? 'badge-vert' : 'badge-or'"><AppIcon :name="e.validee ? 'check-circle' : 'clock'" :size="12" /> {{ e.validee ? 'Validée' : 'Brouillon' }}</span>
            </td>
            <td class="gap-8">
              <button v-if="!e.validee && peutGerer" class="btn btn-view btn-sm" @click="valider(e.id)"><AppIcon name="check-circle" :size="15" /> Valider</button>
              <span v-else-if="!peutGerer" style="font-size:12px;color:var(--texte-sec);">Lecture seule</span>
            </td>
          </tr>
          <tr v-if="loading">
            <td colspan="8" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des écritures...</td>
          </tr>
          <tr v-else-if="!sortedEcritures.length">
            <td colspan="8" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune écriture comptable</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal nouvelle écriture -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head"><h3><AppIcon name="book" :size="15" /> Nouvelle écriture comptable</h3><button class="close-btn" aria-label="Fermer" @click="closeForm()"><AppIcon name="x" :size="18" /></button></div>
        <div class="modal-body">
          <div class="form-grid form-grid-2">
            <div class="form-group"><label>Date *</label><input type="date" v-model="form.date"></div>
            <div class="form-group"><label>Journal *</label>
              <select v-model="form.journal"><option value="VTE">VTE - Ventes</option><option value="ACH">ACH - Achats</option><option value="CAI">CAI - Caisse</option><option value="BAN">BAN - Banque</option><option value="OD">OD - Opérations diverses</option></select></div>
            <div class="form-group"><label>Compte *</label><input type="text" v-model="form.compte" placeholder="Ex: 411, 701, 601..."></div>
            <div class="form-group"><label>Référence</label><input type="text" v-model="form.reference" placeholder="N° pièce"></div>
          </div>
          <div class="form-group" style="margin-top:10px;"><label>Libellé *</label><input type="text" v-model="form.libelle" placeholder="Description de l'opération"></div>
          <div class="form-grid form-grid-2" style="margin-top:10px;">
            <div class="form-group"><label>Débit (FCFA)</label><input type="number" v-model="form.debit" min="0"></div>
            <div class="form-group"><label>Crédit (FCFA)</label><input type="number" v-model="form.credit" min="0"></div>
          </div>
          <div style="margin-top:10px;padding:8px;background:var(--bleu-clair);border-radius:6px;font-size:12px;">
            <AppIcon name="alert-triangle" :size="16" /> Règle : Débit = Crédit pour une écriture équilibrée. Pour une écriture composée, créez plusieurs lignes avec le même numéro de pièce.
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()">Annuler</button>
          <button class="btn btn-nouveau" @click="saveEcriture()"><AppIcon name="save" :size="15" /> Enregistrer</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const peutGerer = computed(() => can(auth.user?.role, 'ecritures.gerer'));

const ecritures = ref([]);
const loading = ref(true);
const { toast } = useToast();
const { confirm } = useConfirm();
const showForm = ref(false);
const filtreJournal = ref('');
const filtreCompte = ref('');
const form = ref({ date: new Date().toISOString().split('T')[0], journal: 'OD', compte: '', libelle: '', debit: 0, credit: 0, reference: '' });

const ecrituresColumns = {
  date: (e) => e?.date,
  journal: (e) => e?.journal,
  compte: (e) => e?.compte,
  libelle: (e) => e?.libelle,
  debit: (e) => e?.debit,
  credit: (e) => e?.credit,
  statut: (e) => (e?.validee ? 'Validée' : 'Brouillon'),
};
const { sortKey, sortDir, toggleSort, sorted: sortedEcritures } = useTableSort(ecritures, ecrituresColumns);

async function exporterEcritures() {
  exporterLignesCSV('comptabilite-ecritures', sortedEcritures.value, ['id', 'date', 'journal', 'compte', 'libelle', 'debit', 'credit', 'statut']);
}

onMounted(loadEcritures);

async function loadEcritures() {
  loading.value = true;
  try {
    const params = new URLSearchParams();
    if (filtreJournal.value) params.append('journal', filtreJournal.value);
    if (filtreCompte.value) params.append('compte', filtreCompte.value);
    params.append('limit', '100');
    const { data } = await api.get(`/comptabilite/ecritures?${params.toString()}`);
    ecritures.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
}

function openForm() {
  form.value = { date: new Date().toISOString().split('T')[0], journal: 'OD', compte: '', libelle: '', debit: 0, credit: 0, reference: '' };
  showForm.value = true;
}

function closeForm() { showForm.value = false; }

async function saveEcriture() {
  if (!form.value.date || !form.value.journal || !form.value.compte || !form.value.libelle) {
    toast({ type: 'warning', message: 'Veuillez remplir tous les champs obligatoires.' });
    return;
  }
  try {
    await api.post('/comptabilite/ecritures', {
      date: form.value.date,
      journal: form.value.journal,
      compte: form.value.compte,
      libelle: form.value.libelle,
      debit: parseFloat(form.value.debit) || 0,
      credit: parseFloat(form.value.credit) || 0,
      reference: form.value.reference || null,
    });
    closeForm();
    loadEcritures();
    toast({ type: 'success', message: 'Écriture enregistrée.' });
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

async function valider(id) {
  const ok = await confirm({ message: 'Valider cette écriture ? Une écriture validée ne peut plus être modifiée.', danger: true });
  if (!ok) return;
  try {
    await api.patch(`/comptabilite/ecritures/${id}/valider`);
    loadEcritures();
    toast({ type: 'success', message: 'Écriture validée.' });
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
