<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <h2 class="section-title" style="margin:0;">📖 Grand livre</h2>
      <div style="display:flex;gap:8px;">
        <input class="search-bar" placeholder="Compte (ex: 411, 701...)" v-model="compte" @keyup.enter="loadGrandLivre">
        <button class="btn btn-primary btn-sm" @click="loadGrandLivre">Charger</button>
      </div>
    </div>

    <div v-if="!ecritures.length && !loading" class="panel">
      <div class="panel-body text-center" style="padding:40px;color:var(--texte-sec);">
        Entrez un numéro de compte et cliquez sur "Charger" pour voir le grand livre.
      </div>
    </div>

    <div v-if="ecritures.length" class="panel">
      <div class="panel-head"><h3>Compte {{ compte }} — {{ ecritures.length }} écriture(s)</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead><tr><th>Date</th><th>Journal</th><th>Libellé</th><th>Référence</th><th>Débit</th><th>Crédit</th><th>Solde cumulé</th></tr></thead>
          <tbody>
            <tr v-for="(e, i) in ecritures" :key="e.id">
              <td>{{ formatDate(e.date) }}</td>
              <td><span class="badge badge-bleu">{{ e.journal }}</span></td>
              <td style="font-size:12px;">{{ e.libelle }}</td>
              <td>{{ e.reference || '—' }}</td>
              <td style="color:var(--bleu-fonce);font-weight:600;">{{ e.debit > 0 ? formatMoney(e.debit) : '—' }}</td>
              <td style="color:var(--vert);font-weight:600;">{{ e.credit > 0 ? formatMoney(e.credit) : '—' }}</td>
              <td style="font-weight:700;">{{ formatMoney(soldeCumule(i)) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr style="background:var(--bleu-clair);font-weight:700;">
              <td colspan="4">TOTAL</td>
              <td style="color:var(--bleu-fonce);">{{ formatMoney(totalDebit) }}</td>
              <td style="color:var(--vert);">{{ formatMoney(totalCredit) }}</td>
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

const ecritures = ref([]);
const compte = ref('');
const loading = ref(false);

async function loadGrandLivre() {
  if (!compte.value) { alert('Veuillez entrer un numéro de compte.'); return; }
  loading.value = true;
  try {
    const { data } = await api.get(`/comptabilite/grand-livre/${compte.value}`);
    ecritures.value = data || [];
  } catch (err) { console.error(err); alert(err.response?.data?.message || 'Erreur'); }
  finally { loading.value = false; }
}

const totalDebit = computed(() => ecritures.value.reduce((s, e) => s + (e.debit || 0), 0));
const totalCredit = computed(() => ecritures.value.reduce((s, e) => s + (e.credit || 0), 0));

function soldeCumule(i) {
  let solde = 0;
  for (let j = 0; j <= i; j++) {
    solde += (ecritures.value[j].debit || 0) - (ecritures.value[j].credit || 0);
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
