<template>
  <div>
    <div class="kpi-grid">
      <div class="kpi bleu">
        <div class="kpi-label">CA total</div>
        <div class="kpi-val">{{ formatMoney(dashboard.ca) }} FCFA</div>
        <div class="kpi-icon">💰</div>
      </div>
      <div class="kpi vert">
        <div class="kpi-label">Bénéfice total</div>
        <div class="kpi-val">{{ formatMoney(dashboard.benefice) }} FCFA</div>
        <div class="kpi-icon">📈</div>
      </div>
      <div class="kpi or">
        <div class="kpi-label">Coût achats</div>
        <div class="kpi-val">{{ formatMoney(dashboard.coutAchat) }} FCFA</div>
        <div class="kpi-icon">🛍️</div>
      </div>
      <div class="kpi rouge">
        <div class="kpi-label">Commissions livreur</div>
        <div class="kpi-val">{{ formatMoney(dashboard.commissions) }} FCFA</div>
        <div class="kpi-icon">🚚</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-head"><h3>📅 Synthèse par mois</h3></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead><tr><th>Mois</th><th>CA</th><th>Achats</th><th>Bénéfice</th><th>Marge</th></tr></thead>
            <tbody>
              <tr v-for="m in synthese" :key="m.mois">
                <td>{{ m.mois }}</td>
                <td>{{ formatMoney(m.ca) }}</td>
                <td>{{ formatMoney(m.achats) }}</td>
                <td style="font-weight:700;color:var(--vert);">{{ formatMoney(m.benefice) }}</td>
                <td>{{ m.marge }}%</td>
              </tr>
              <tr v-if="!synthese.length">
                <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune donnée</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3>💳 Créances clients</h3></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead><tr><th>Client</th><th>Reste à payer</th><th>Échéance</th></tr></thead>
            <tbody>
              <tr v-for="c in creances" :key="c.commande.id">
                <td>{{ c.commande.clientNom }}</td>
                <td><strong style="color:var(--rouge);">{{ formatMoney(c.reste) }} FCFA</strong></td>
                <td>{{ c.commande.echeance ? formatDate(c.commande.echeance) : '—' }} <span v-if="c.retard" class="badge badge-rouge">En retard</span></td>
              </tr>
              <tr v-if="!creances.length">
                <td colspan="3" class="text-center" style="color:var(--vert);padding:20px;">✅ Aucune créance en attente</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>🏪 CA par client (Top 10)</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead><tr><th>Client</th><th>CA total</th><th>Nb cmd</th></tr></thead>
          <tbody>
            <tr v-for="c in topClients" :key="c.nom">
              <td>{{ c.nom }}</td>
              <td><strong>{{ formatMoney(c.ca) }} FCFA</strong></td>
              <td>{{ c.nb }}</td>
            </tr>
            <tr v-if="!topClients.length">
              <td colspan="3" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune donnée</td>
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

const dashboard = ref({});
const synthese = ref([]);
const creances = ref([]);
const topClients = ref([]);
const loading = ref(true);

onMounted(async () => {
  loading.value = true;
  try {
    const [d, s, c, t] = await Promise.all([
      api.get('/finances/dashboard'),
      api.get('/finances/synthese-mensuelle'),
      api.get('/finances/creances'),
      api.get('/finances/top-clients'),
    ]);
    dashboard.value = d.data || {};
    synthese.value = s.data || [];
    creances.value = c.data || [];
    topClients.value = t.data || [];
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
