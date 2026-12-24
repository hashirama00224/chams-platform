<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <h2 class="section-title" style="margin:0;"><AppIcon name="book" :size="20" /> Grand livre</h2>
      <div style="display:flex;gap:8px;">
        <input class="search-bar" placeholder="Compte (ex: 411, 701...)" v-model="compte" @keyup.enter="loadGrandLivre">
        <button class="btn btn-primary btn-sm" @click="loadGrandLivre">Charger</button>
      </div>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="loadGrandLivre">Réessayer</button>
    </div>

    <div v-if="!ecritures.length && !loading" class="panel">
      <div class="panel-body text-center" style="padding:40px;color:var(--texte-sec);">
        Entrez un numéro de compte et cliquez sur "Charger" pour voir le grand livre.
      </div>
    </div>

    <div v-if="ecritures.length" class="panel">
      <div class="panel-head"><h3>Compte {{ compte }} — {{ ecritures.length }} écriture(s)</h3><button class="btn btn-ghost btn-sm" @click="exporterGrandLivre"><AppIcon name="download" :size="14" /> Exporter</button></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th>Journal</th>
              <th>Libellé</th>
              <th>Référence</th>
              <th>Débit</th>
              <th>Crédit</th>
              <th>Solde cumulé</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, i) in sortedEcrites" :key="e.id">
              <td>{{ formatDate(e.date) }}</td>
              <td><span class="badge badge-bleu">{{ e.journal }}</span></td>
              <td style="font-size:12px;">{{ e.libelle }}</td>
              <td>{{ e.reference || '—' }}</td>
              <td style="color:var(--bleu-fonce);font-weight:600;">{{ e.debit > 0 ? formatMoney(e.debit) : '—' }}</td>
              <td style="color:var(--c-text);font-weight:600;">{{ e.credit > 0 ? formatMoney(e.credit) : '-' }}</td>
              <td style="font-weight:700;">{{ formatMoney(soldeCumule(i)) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr style="background:var(--bleu-clair);font-weight:700;">
              <td colspan="4">TOTAL</td>
              <td style="color:var(--bleu-fonce);">{{ formatMoney(totalDebit) }}</td>
              <td style="color:var(--c-text);">{{ formatMoney(totalCredit) }}</td>
              <td>{{ formatMoney(totalDebit - totalCredit) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';

const ecritures = ref([]);
const compte = ref('');
const loading = ref(false);
const erreur = ref('');
const { toast } = useToast();

const { sortKey, sortDir, toggleSort, sorted: sortedEcrites } = useTableSort(ecritures, { date: (e) => e?.date });

async function exporterGrandLivre() {
  exporterLignesCSV(`grand-livre-${compte.value}`, sortedEcrites.value, ['date', 'journal', 'libelle', 'reference', 'debit', 'credit', 'soldeCumule']);
}

async function loadGrandLivre() {
  if (!compte.value) { toast({ type: 'warning', message: 'Veuillez entrer un numéro de compte.' }); return; }
  loading.value = true;
  erreur.value = '';
  try {
    const { data } = await api.get(`/comptabilite/grand-livre/${compte.value}`);
    ecritures.value = data || [];
  } catch (err) {
    ecritures.value = [];
    erreur.value = err.response?.data?.message || 'Impossible de charger le grand livre.';
  }
  finally { loading.value = false; }
}

const totalDebit = computed(() => ecritures.value.reduce((s, e) => s + (e.debit || 0), 0));
const totalCredit = computed(() => ecritures.value.reduce((s, e) => s + (e.credit || 0), 0));

function soldeCumule(i) {
  let solde = 0;
  for (let j = 0; j <= i; j++) {
    solde += (sortedEcrites.value[j]?.debit || 0) - (sortedEcrites.value[j]?.credit || 0);
  }
  return solde;
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
