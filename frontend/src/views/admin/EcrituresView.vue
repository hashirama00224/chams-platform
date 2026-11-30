<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <h2 class="section-title" style="margin:0;">📒 Écritures comptables</h2>
      <button class="btn btn-nouveau" @click="openForm()">＋ Nouvelle écriture</button>
    </div>

    <!-- Filtres -->
    <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;">
      <select v-model="filtreJournal" @change="loadEcritures" style="padding:8px 12px;border:1.5px solid var(--gris-bord);border-radius:7px;font-size:13px;">
        <option value="">Tous les journaux</option>
        <option value="VTE">VTE - Ventes</option>
        <option value="ACH">ACH - Achats</option>
        <option value="CAI">CAI - Caisse</option>
        <option value="BAN">BAN - Banque</option>
        <option value="OD">OD - Opérations diverses</option>
      </select>
      <input class="search-bar" placeholder="🔍 Compte..." v-model="filtreCompte" @input="loadEcritures">
    </div>

    <div class="panel">
      <table>
        <thead><tr><th>Date</th><th>Journal</th><th>Compte</th><th>Libellé</th><th>Débit</th><th>Crédit</th><th>Statut</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="e in ecritures" :key="e.id">
            <td>{{ formatDate(e.date) }}</td>
            <td><span class="badge badge-bleu">{{ e.journal }}</span></td>
            <td><strong>{{ e.compte }}</strong></td>
            <td style="font-size:12px;">{{ e.libelle }}</td>
            <td style="color:var(--bleu-fonce);font-weight:600;">{{ e.debit > 0 ? formatMoney(e.debit) : '—' }}</td>
            <td style="color:var(--vert);font-weight:600;">{{ e.credit > 0 ? formatMoney(e.credit) : '—' }}</td>
            <td>
              <span class="badge" :class="e.validee ? 'badge-vert' : 'badge-or'">{{ e.validee ? '✅ Validée' : '⏳ Brouillon' }}</span>
            </td>
            <td class="gap-8">
              <button v-if="!e.validee" class="btn btn-view btn-sm" @click="valider(e.id)">✅ Valider</button>
            </td>
          </tr>
          <tr v-if="!ecritures.length">
            <td colspan="8" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune écriture comptable</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal nouvelle écriture -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head"><h3>📒 Nouvelle écriture comptable</h3><button class="close-btn" @click="closeForm()">✕</button></div>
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
            ⚠️ Règle : Débit = Crédit pour une écriture équilibrée. Pour une écriture composée, créez plusieurs lignes avec le même numéro de pièce.
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()">Annuler</button>
          <button class="btn btn-nouveau" @click="saveEcriture()">💾 Enregistrer</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';

const ecritures = ref([]);
const loading = ref(true);
const showForm = ref(false);
const filtreJournal = ref('');
const filtreCompte = ref('');
const form = ref({ date: new Date().toISOString().split('T')[0], journal: 'OD', compte: '', libelle: '', debit: 0, credit: 0, reference: '' });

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
    alert('Veuillez remplir tous les champs obligatoires.');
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
  } catch (err) { console.error(err); alert(err.response?.data?.message || 'Erreur'); }
}

async function valider(id) {
  if (!confirm('Valider cette écriture ? Une écriture validée ne peut plus être modifiée.')) return;
  try {
    await api.patch(`/comptabilite/ecritures/${id}/valider`);
    loadEcritures();
  } catch (err) { console.error(err); alert(err.response?.data?.message || 'Erreur'); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
