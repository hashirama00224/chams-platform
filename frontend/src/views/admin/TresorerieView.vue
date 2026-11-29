<template>
  <div>
    <div class="kpi-grid">
      <div class="kpi vert">
        <div class="kpi-label">Trésorerie disponible</div>
        <div class="kpi-val">{{ formatMoney(situation.totalDisponible) }} FCFA</div>
        <div class="kpi-icon">🏦</div>
      </div>
      <div class="kpi rouge">
        <div class="kpi-label">Créances clients</div>
        <div class="kpi-val">{{ formatMoney(situation.creances) }} FCFA</div>
        <div class="kpi-icon">💳</div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>🏦 Comptes</h3></div>
      <div class="panel-body">
        <div class="stat-row">
          <div v-for="c in comptes" :key="c.id" class="stat-item">
            <div class="val">{{ formatMoney(c.solde) }}</div>
            <div class="lbl">{{ c.nom }} ({{ c.type }})</div>
          </div>
          <div v-if="!comptes.length" class="stat-item">
            <div class="lbl">Aucun compte</div>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>💳 Derniers mouvements</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead><tr><th>Date</th><th>Compte</th><th>Type</th><th>Libellé</th><th>Montant</th></tr></thead>
          <tbody>
            <tr v-for="m in mouvements" :key="m.id">
              <td>{{ formatDate(m.date) }}</td>
              <td>{{ m.compte?.nom || '—' }}</td>
              <td><span class="badge" :class="m.type === 'ENCAISSEMENT' ? 'badge-vert' : 'badge-rouge'">{{ m.type }}</span></td>
              <td>{{ m.libelle }}</td>
              <td><strong>{{ formatMoney(m.montant) }} FCFA</strong></td>
            </tr>
            <tr v-if="!mouvements.length">
              <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun mouvement</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';

const comptes = ref([]);
const mouvements = ref([]);
const situation = ref({});
const loading = ref(true);

onMounted(async () => {
  loading.value = true;
  try {
    const [c, m, s] = await Promise.all([
      api.get('/tresorerie/comptes'),
      api.get('/tresorerie/mouvements?limit=20'),
      api.get('/tresorerie/situation'),
    ]);
    comptes.value = c.data || [];
    mouvements.value = m.data.data || [];
    situation.value = s.data || {};
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
