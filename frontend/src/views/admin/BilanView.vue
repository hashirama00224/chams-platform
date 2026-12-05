<template>
  <div>
    <h2 class="section-title"><AppIcon name="chart-bar" :size="20" /> Bilan comptable</h2>
    <p style="color:var(--texte-sec);font-size:13px;margin-bottom:16px;">Le bilan présente l'actif (ce que l'entreprise possède) et le passif (ce que l'entreprise doit).</p>

    <div class="grid-2">
      <!-- ACTIF -->
      <div class="panel">
        <div class="panel-head" style="background:var(--bleu);"><h3 style="color:white;">ACTIF</h3></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead>
              <tr>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyActif === 'compte' }" @click="toggleSortActif('compte')">Compte <AppIcon v-if="sortKeyActif === 'compte'" :name="sortDirActif === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyActif === 'montant' }" @click="toggleSortActif('montant')">Montant <AppIcon v-if="sortKeyActif === 'montant'" :name="sortDirActif === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in sortedActif" :key="b.compte">
                <td>{{ b.compte }} — {{ nomCompte(b.compte) }}</td>
                <td style="text-align:right;font-weight:600;">{{ formatMoney(Math.abs(b.solde)) }} FCFA</td>
              </tr>
              <tr style="background:var(--bleu-clair);font-weight:700;">
                <td>TOTAL ACTIF</td>
                <td style="text-align:right;">{{ formatMoney(totalActif) }} FCFA</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- PASSIF -->
      <div class="panel">
        <div class="panel-head" style="background:var(--vert);"><h3 style="color:white;">PASSIF</h3></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead>
              <tr>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyPassif === 'compte' }" @click="toggleSortPassif('compte')">Compte <AppIcon v-if="sortKeyPassif === 'compte'" :name="sortDirPassif === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
                <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKeyPassif === 'montant' }" @click="toggleSortPassif('montant')">Montant <AppIcon v-if="sortKeyPassif === 'montant'" :name="sortDirPassif === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in sortedPassif" :key="b.compte">
                <td>{{ b.compte }} — {{ nomCompte(b.compte) }}</td>
                <td style="text-align:right;font-weight:600;">{{ formatMoney(Math.abs(b.solde)) }} FCFA</td>
              </tr>
              <tr style="background:var(--vert-clair);font-weight:700;">
                <td>TOTAL PASSIF</td>
                <td style="text-align:right;">{{ formatMoney(totalPassif) }} FCFA</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Vérification -->
    <div class="panel" style="margin-top:16px;">
      <div class="panel-body" style="text-align:center;">
        <div v-if="Math.abs(totalActif - totalPassif) < 0.01" style="color:var(--vert);font-weight:700;font-size:16px;">
          <AppIcon name="check-circle" :size="16" /> Bilan équilibré : Actif = Passif
        </div>
        <div v-else style="color:var(--rouge);font-weight:700;font-size:16px;">
          <AppIcon name="alert-triangle" :size="16" /> Déséquilibre : {{ formatMoney(Math.abs(totalActif - totalPassif)) }} FCFA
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

const balance = ref([]);
const loading = ref(true);

const actif = computed(() => balance.value.filter(b => b.compte.startsWith('1') || b.compte.startsWith('2') || b.compte.startsWith('3') || b.compte.startsWith('4') || b.compte.startsWith('5')));
const passif = computed(() => balance.value.filter(b => b.compte.startsWith('4') || b.compte.startsWith('5') || b.compte.startsWith('1') || b.compte.startsWith('2') || b.compte.startsWith('3')));

const actifColumns = { compte: (b) => b?.compte, montant: (b) => b?.solde };
const { sortKey: sortKeyActif, sortDir: sortDirActif, toggleSort: toggleSortActif, sorted: sortedActif } = useTableSort(actif, actifColumns);

const passifColumns = { compte: (b) => b?.compte, montant: (b) => b?.solde };
const { sortKey: sortKeyPassif, sortDir: sortDirPassif, toggleSort: toggleSortPassif, sorted: sortedPassif } = useTableSort(passif, passifColumns);

const totalActif = computed(() => actif.value.reduce((s, b) => s + Math.abs(b.solde || 0), 0));
const totalPassif = computed(() => passif.value.reduce((s, b) => s + Math.abs(b.solde || 0), 0));

onMounted(async () => {
  loading.value = true;
  try {
    const { data } = await api.get('/comptabilite/balance');
    balance.value = data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});

function nomCompte(code) {
  const noms = {
    '1': 'Comptes de capitaux',
    '2': 'Comptes d\'immobilisations',
    '3': 'Comptes de stocks',
    '4': 'Comptes de tiers',
    '5': 'Comptes de trésorerie',
    '6': 'Comptes de charges',
    '7': 'Comptes de produits',
  };
  return noms[code.charAt(0)] || 'Autre';
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
</script>
