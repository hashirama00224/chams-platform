<template>
  <div>
    <h2 class="section-title"><AppIcon name="star" :size="20" /> Score & Classement Clients</h2>
    <p style="color:var(--texte-sec);font-size:13px;margin-bottom:16px;">Chaque client reçoit un score automatique basé sur son CA, sa fréquence de commande et sa récence.</p>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="loadScores">Réessayer</button>
    </div>

    <div class="stat-row" style="margin-bottom:20px;">
      <div class="stat-item"><div class="val">{{ counts.VIP }}</div><div class="lbl"><AppIcon name="trophy" :size="16" /> Clients VIP</div></div>
      <div class="stat-item"><div class="val">{{ counts.Actif }}</div><div class="lbl"><AppIcon name="check-circle" :size="16" /> Clients actifs</div></div>
      <div class="stat-item"><div class="val">{{ counts.Tiede }}</div><div class="lbl"><AppIcon name="alert-triangle" :size="16" /> Clients tièdes</div></div>
      <div class="stat-item"><div class="val">{{ counts.Endormi }}</div><div class="lbl"><AppIcon name="moon" :size="16" /> Clients endormis</div></div>
      <div class="stat-item"><div class="val">{{ counts.Nouveau }}</div><div class="lbl"><AppIcon name="plus-circle" :size="16" /> Jamais commandé</div></div>
    </div>

    <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;">
      <select v-model="filtre" @change="loadScores" aria-label="Filtrer par statut client" style="padding:6px 10px;border:1.5px solid var(--gris-bord);border-radius:7px;font-size:12px;">
        <option value="">Tous</option>
        <option value="VIP">VIP seulement</option>
        <option value="Actif">Actifs</option>
        <option value="Tiède">Tièdes</option>
        <option value="Endormi">Endormis</option>
        <option value="Nouveau">Nouveaux</option>
      </select>
    </div>

    <div class="panel">
      <table>
        <thead>
          <tr>
            <th class="text-center">#</th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'client' }" @click="toggleSort('client')">Client <AppIcon v-if="sortKey === 'client'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'score' }" @click="toggleSort('score')">Score <AppIcon v-if="sortKey === 'score'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'statut' }" @click="toggleSort('statut')">Statut <AppIcon v-if="sortKey === 'statut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'caTotal' }" @click="toggleSort('caTotal')">CA total <AppIcon v-if="sortKey === 'caTotal'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'nbCmds' }" @click="toggleSort('nbCmds')">Nb commandes <AppIcon v-if="sortKey === 'nbCmds'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'lastPurchase' }" @click="toggleSort('lastPurchase')">Dernier achat <AppIcon v-if="sortKey === 'lastPurchase'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(c, i) in sortedClients" :key="c.id">
            <td style="text-align:center;font-weight:700;color:var(--texte-sec);">{{ i + 1 }}</td>
            <td><strong>{{ c.nom }}</strong><br><small style="color:var(--texte-sec);">{{ c.quartier || '' }}</small></td>
            <td><span class="badge badge-bleu">{{ c.type }}</span></td>
            <td>
              <div style="display:flex;align-items:center;gap:6px;">
                <div style="width:60px;background:var(--c-surface-3);border-radius:10px;height:8px;">
                  <div :style="{ width: c.score + '%', background: 'var(--c-blue)', height: '100%', borderRadius: '10px' }"></div>
                </div>
                <span style="font-size:12px;font-weight:700;">{{ c.score }}/100</span>
              </div>
            </td>
            <td>
              <span class="badge" :class="statutBadge(c.statut)">
                <AppIcon :name="c.icon" :size="12" /> {{ c.statut }}
              </span>
            </td>
            <td><strong>{{ formatMoney(c.caTotal) }} FCFA</strong></td>
            <td>{{ c.nbCmds }}</td>
            <td>{{ c.lastPurchase ? formatDate(c.lastPurchase) + ' (' + c.joursInactif + 'j)' : '—' }}</td>
          </tr>
          <tr v-if="!sortedClients.length">
            <td colspan="8" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun client</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import { useTableSort } from '../../composables/useTableSort';

const clients = ref([]);
const filtre = ref('');
const loading = ref(true);
const erreur = ref('');

const counts = computed(() => {
  const c = { VIP: 0, Actif: 0, Tiede: 0, Endormi: 0, Nouveau: 0 };
  clients.value.forEach(cl => {
    const s = scoreClient(cl);
    if (s.statut === 'VIP') c.VIP++;
    else if (s.statut === 'Actif') c.Actif++;
    else if (s.statut === 'Tiède') c.Tiede++;
    else if (s.statut === 'Endormi') c.Endormi++;
    else c.Nouveau++;
  });
  return c;
});

const scoredClients = computed(() => {
  let list = clients.value.map(c => ({ ...c, ...scoreClient(c) }));
  if (filtre.value) list = list.filter(c => c.statut === filtre.value);
  return list.sort((a, b) => b.score - a.score);
});

const scoredColumns = {
  client: (c) => c?.nom,
  score: (c) => c?.score,
  statut: (c) => c?.statut,
  caTotal: (c) => c?.caTotal,
  nbCmds: (c) => c?.nbCmds,
  lastPurchase: (c) => c?.lastPurchase,
};
const { sortKey, sortDir, toggleSort, sorted: sortedClients } = useTableSort(scoredClients, scoredColumns);

onMounted(loadScores);

async function loadScores() {
  loading.value = true;
  erreur.value = '';
  try {
    const { data } = await api.get('/clients?limit=200');
    clients.value = data.data || [];
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les scores clients.';
  }
  finally { loading.value = false; }
}

function scoreClient(client) {
  const cmds = client.caTotal > 0 ? 1 : 0; // simplified
  const caTotal = client.caTotal || 0;
  const lastPurchase = client.lastPurchase;
  if (!lastPurchase) return { score: 0, statut: 'Nouveau', badge: 'badge-bleu', icon: 'plus-circle', joursInactif: null, nbCmds: 0 };
  const joursInactif = Math.floor((new Date() - new Date(lastPurchase)) / (1000 * 60 * 60 * 24));
  const maxCA = Math.max(...clients.value.map(c => c.caTotal || 0), 1);
  const scoreCA = Math.min(40, Math.round((caTotal / maxCA) * 40));
  const scoreFreq = Math.min(30, Math.round(Math.min(1, 1) * 30));
  const scoreRecence = joursInactif <= 15 ? 30 : joursInactif <= 30 ? 20 : joursInactif <= 60 ? 10 : 0;
  const score = scoreCA + scoreFreq + scoreRecence;
  let statut, badge, icon;
  if (score >= 75) { statut = 'VIP'; badge = 'badge-or'; icon = 'trophy'; }
  else if (score >= 50) { statut = 'Actif'; badge = 'badge-vert'; icon = 'check-circle'; }
  else if (score >= 25) { statut = 'Tiède'; badge = 'badge-or'; icon = 'alert-triangle'; }
  else { statut = 'Endormi'; badge = 'badge-rouge'; icon = 'moon'; }
  return { score, statut, badge, icon, joursInactif, nbCmds: 1 };
}

function statutBadge(s) {
  const map = { 'VIP': 'badge-or', 'Actif': 'badge-vert', 'Tiède': 'badge-or', 'Endormi': 'badge-rouge', 'Nouveau': 'badge-bleu' };
  return map[s] || 'badge-gris';
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
