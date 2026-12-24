<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="chart-bar" :size="20" /> Bilan comptable</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Actif = soldes débiteurs des classes 1 à 5 · Passif = soldes créditeurs + résultat de l'exercice (produits classe 7 − charges classe 6).
        </p>
      </div>
      <button class="btn btn-ghost" @click="charger" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button class="btn btn-ghost btn-sm" @click="charger" :disabled="loading">Réessayer</button>
    </div>

    <div v-if="loading" class="panel">
      <div class="panel-body text-center" style="padding:30px;color:var(--texte-sec);">
        <AppIcon name="clock" :size="16" /> Chargement du bilan…
      </div>
    </div>

    <template v-else-if="!erreur">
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
                <tr v-for="b in sortedActif" :key="b.cle">
                  <td>{{ b.compte === 'Résultat' ? b.nom : `${b.compte} — ${b.nom}` }}</td>
                  <td style="text-align:right;font-weight:600;">{{ formatMoney(b.montant) }} FCFA</td>
                </tr>
                <tr v-if="!sortedActif.length">
                  <td colspan="2" class="text-center" style="color:var(--texte-sec);padding:16px;">Aucun compte d'actif</td>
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
                <tr v-for="b in sortedPassif" :key="b.cle">
                  <td>{{ b.compte === 'Résultat' ? b.nom : `${b.compte} — ${b.nom}` }}</td>
                  <td style="text-align:right;font-weight:600;">{{ formatMoney(b.montant) }} FCFA</td>
                </tr>
                <tr v-if="!sortedPassif.length">
                  <td colspan="2" class="text-center" style="color:var(--texte-sec);padding:16px;">Aucun compte de passif</td>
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

      <!-- Compte de résultat -->
      <div class="panel" style="margin-top:16px;">
        <div class="panel-head"><h3><AppIcon name="file-text" :size="16" /> Résultat de l'exercice (classes 6 et 7)</h3></div>
        <div class="panel-body">
          <div class="stat-row">
            <div class="stat-item">
              <div class="val">{{ formatMoney(totalProduits) }}</div>
              <div class="lbl">Produits (classe 7) — FCFA</div>
            </div>
            <div class="stat-item">
              <div class="val">{{ formatMoney(totalCharges) }}</div>
              <div class="lbl">Charges (classe 6) — FCFA</div>
            </div>
            <div class="stat-item">
              <div class="val" :style="{ color: resultatExercice >= 0 ? 'var(--vert)' : 'var(--rouge)' }">
                {{ formatMoney(Math.abs(resultatExercice)) }}
              </div>
              <div class="lbl">{{ resultatExercice >= 0 ? 'Bénéfice' : 'Perte' }} — FCFA</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Vérification -->
      <div class="panel" style="margin-top:16px;">
        <div class="panel-body" style="text-align:center;">
          <div v-if="equilibre" style="color:var(--vert);font-weight:700;font-size:16px;">
            <AppIcon name="check-circle" :size="16" /> Bilan équilibré : Actif = Passif ({{ formatMoney(totalActif) }} FCFA)
          </div>
          <div v-else style="color:var(--rouge);font-weight:700;font-size:16px;">
            <AppIcon name="alert-triangle" :size="16" /> Déséquilibre : {{ formatMoney(Math.abs(ecart)) }} FCFA
            (Actif {{ formatMoney(totalActif) }} / Passif {{ formatMoney(totalPassif) }})
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import { useTableSort } from '../../composables/useTableSort';

const balance = ref([]);
const loading = ref(true);
const erreur = ref('');

const estClasseBilan = (compte) => {
  const c = String(compte || '').charAt(0);
  return c >= '1' && c <= '5';
};

const totalProduits = computed(() =>
  balance.value
    .filter((b) => String(b.compte || '').startsWith('7'))
    .reduce((s, b) => s - Number(b.solde || 0), 0),
);

const totalCharges = computed(() =>
  balance.value
    .filter((b) => String(b.compte || '').startsWith('6'))
    .reduce((s, b) => s + Number(b.solde || 0), 0),
);

const resultatExercice = computed(() => totalProduits.value - totalCharges.value);

const lignesActif = computed(() => {
  const lignes = balance.value
    .filter((b) => estClasseBilan(b.compte) && Number(b.solde || 0) > 0)
    .map((b) => ({
      cle: b.compte,
      compte: b.compte,
      nom: nomCompte(b.compte),
      montant: Number(b.solde || 0),
    }));
  if (resultatExercice.value < 0) {
    lignes.push({
      cle: 'Resultat',
      compte: 'Résultat',
      nom: "Résultat de l'exercice (perte)",
      montant: Math.abs(resultatExercice.value),
    });
  }
  return lignes;
});

const lignesPassif = computed(() => {
  const lignes = balance.value
    .filter((b) => estClasseBilan(b.compte) && Number(b.solde || 0) < 0)
    .map((b) => ({
      cle: b.compte,
      compte: b.compte,
      nom: nomCompte(b.compte),
      montant: Math.abs(Number(b.solde || 0)),
    }));
  if (resultatExercice.value > 0) {
    lignes.push({
      cle: 'Resultat',
      compte: 'Résultat',
      nom: "Résultat de l'exercice (bénéfice)",
      montant: resultatExercice.value,
    });
  }
  return lignes;
});

const actifColumns = { compte: (b) => b?.compte, montant: (b) => b?.montant };
const { sortKey: sortKeyActif, sortDir: sortDirActif, toggleSort: toggleSortActif, sorted: sortedActif } = useTableSort(lignesActif, actifColumns);

const passifColumns = { compte: (b) => b?.compte, montant: (b) => b?.montant };
const { sortKey: sortKeyPassif, sortDir: sortDirPassif, toggleSort: toggleSortPassif, sorted: sortedPassif } = useTableSort(lignesPassif, passifColumns);

const totalActif = computed(() => lignesActif.value.reduce((s, l) => s + l.montant, 0));
const totalPassif = computed(() => lignesPassif.value.reduce((s, l) => s + l.montant, 0));
const ecart = computed(() => totalActif.value - totalPassif.value);
const equilibre = computed(() => Math.abs(ecart.value) < 0.01);

async function charger() {
  loading.value = true;
  erreur.value = '';
  try {
    const { data } = await api.get('/comptabilite/balance');
    balance.value = Array.isArray(data) ? data : [];
  } catch (err) {
    balance.value = [];
    erreur.value = err.response?.data?.message || 'Impossible de charger la balance comptable. Vérifiez votre connexion et réessayez.';
  } finally {
    loading.value = false;
  }
}

onMounted(charger);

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
  return noms[String(code || '').charAt(0)] || 'Autre';
}

function formatMoney(n) {
  return (Math.round(Number(n || 0) * 100) / 100).toLocaleString('fr-FR');
}
</script>
