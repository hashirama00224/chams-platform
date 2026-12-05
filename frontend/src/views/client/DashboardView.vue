<template>
  <div>
    <div v-if="loading" class="text-center py-12" style="color:var(--texte-sec);">Chargement...</div>

    <div v-else-if="dashboard" class="kpi-grid">
      <div class="kpi bleu">
        <div class="kpi-label">Total achats</div>
        <div class="kpi-val">{{ formatMoney(dashboard.totalAchats) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="wallet" :size="30" /></div>
      </div>
      <div class="kpi vert">
        <div class="kpi-label">CA livré</div>
        <div class="kpi-val">{{ formatMoney(dashboard.caLivre) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="trending-up" :size="30" /></div>
      </div>
      <div class="kpi rouge">
        <div class="kpi-label">Créances</div>
        <div class="kpi-val">{{ formatMoney(dashboard.creances) }} FCFA</div>
        <div class="kpi-icon"><AppIcon name="credit-card" :size="30" /></div>
      </div>
      <div class="kpi or">
        <div class="kpi-label">Commandes</div>
        <div class="kpi-val">{{ dashboard.nbCommandes }}</div>
        <div class="kpi-sub">{{ dashboard.nbCommandesLivrees }} livrées</div>
        <div class="kpi-icon"><AppIcon name="cart" :size="30" /></div>
      </div>
    </div>

    <div class="grid-2" v-if="dashboard">
      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="star" :size="16" /> Vos produits fréquents</h3></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead><tr><th>Produit</th><th>Nb commandes</th><th>Quantité</th></tr></thead>
            <tbody>
              <tr v-for="p in dashboard.topProduits" :key="p.id">
                <td><strong>{{ p.nom }}</strong></td>
                <td>{{ p.nb }}</td>
                <td>{{ p.qte }}</td>
              </tr>
              <tr v-if="!dashboard.topProduits?.length">
                <td colspan="3" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucun achat pour le moment.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="clipboard" :size="16" /> Dernières commandes</h3></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead><tr><th>N°</th><th>Date</th><th>Montant</th><th>Statut</th></tr></thead>
            <tbody>
              <tr v-for="c in dashboard.dernieresCommandes" :key="c.id">
                <td><strong>{{ c.num }}</strong></td>
                <td>{{ formatDate(c.date) }}</td>
                <td>{{ formatMoney(c.total) }} FCFA</td>
                <td><span class="badge" :class="statutBadge(c.statut)">{{ c.statut }}</span></td>
              </tr>
              <tr v-if="!dashboard.dernieresCommandes?.length">
                <td colspan="4" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune commande pour le moment.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useAuthStore } from '../../stores/auth';
import { useRouter } from 'vue-router';
import api from '../../services/api';

const auth = useAuthStore();
const router = useRouter();
const dashboard = ref(null);
const loading = ref(true);

onMounted(async () => {
  try {
    const clientId = auth.user?.clientId;
    if (clientId) {
      const { data } = await api.get(`/clients/${clientId}/dashboard`);
      dashboard.value = data;
    }
  } catch (err) {
    console.error('Erreur chargement dashboard:', err);
  } finally {
    loading.value = false;
  }
});

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}
function statutBadge(s) {
  const map = { 'BROUILLON': 'badge-gris', 'EN_ATTENTE_VALIDATION': 'badge-or', 'VALIDEE': 'badge-bleu', 'EN_PREPARATION': 'badge-or', 'PRETE': 'badge-bleu', 'EXPEDIEE': 'badge-bleu', 'LIVREE': 'badge-vert', 'ANNULEE': 'badge-rouge' };
  return map[s] || 'badge-gris';
}
</script>
