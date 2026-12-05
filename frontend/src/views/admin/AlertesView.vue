<template>
  <div>
    <h2 class="section-title"><AppIcon name="bell" :size="20" /> Centre d'alertes</h2>

    <!-- Alertes stock -->
    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="package" :size="16" /> Stock : ruptures et stock faible</h3>
        <div class="row">
          <button class="btn btn-ghost btn-sm" @click="exporterAlertes" :disabled="loading"><AppIcon name="download" :size="14" /> Exporter</button>
          <button class="btn btn-info btn-sm" @click="$router.push('/admin/produits')"><AppIcon name="package" :size="15" /> Gérer le stock</button>
        </div>
      </div>
      <div class="panel-body" style="padding:0;">
        <table v-if="!loading">
          <thead><tr><th>Produit</th><th>Catégorie</th><th>Stock</th><th>Seuil</th><th>Niveau</th></tr></thead>
          <tbody>
            <tr v-for="p in alertes.ruptures" :key="'r'+p.id">
              <td><strong>{{ p.nom }}</strong></td>
              <td>{{ p.categorie }}</td>
              <td style="font-weight:700;color:var(--rouge);">{{ p.stock }}</td>
              <td>{{ p.seuilAlerte }}</td>
              <td><span class="badge badge-rouge">Rupture</span></td>
            </tr>
            <tr v-for="p in alertes.faibles" :key="'f'+p.id">
              <td><strong>{{ p.nom }}</strong></td>
              <td>{{ p.categorie }}</td>
              <td style="font-weight:700;color:var(--orange);">{{ p.stock }}</td>
              <td>{{ p.seuilAlerte }}</td>
              <td><span class="badge badge-or">Stock faible</span></td>
            </tr>
            <tr v-if="loading">
              <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des alertes…</td>
            </tr>
            <tr v-else-if="!alertes.ruptures?.length && !alertes.faibles?.length">
              <td colspan="5" class="text-center" style="color:var(--vert);padding:24px;"><AppIcon name="check-circle" :size="16" /> Aucune alerte de stock</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Créances -->
    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="credit-card" :size="16" /> Créances à recouvrer</h3>
        <div class="row">
          <button class="btn btn-ghost btn-sm" @click="exporterCreances" :disabled="loading"><AppIcon name="download" :size="14" /> Exporter</button>
          <button class="btn btn-info btn-sm" @click="$router.push('/admin/finances')"><AppIcon name="wallet" :size="15" /> Voir les finances</button>
        </div>
      </div>
      <div class="panel-body" style="padding:0;">
        <table v-if="!loading">
          <thead><tr><th>Client</th><th>Commande</th><th>Reste à payer</th><th>Échéance</th></tr></thead>
          <tbody>
            <tr v-for="c in creances" :key="c.commande.id">
              <td><strong>{{ c.commande.clientNom }}</strong></td>
              <td>{{ c.commande.num }}</td>
              <td style="color:var(--rouge);font-weight:700;">{{ formatMoney(c.reste) }} FCFA</td>
              <td>{{ c.commande.echeance ? formatDate(c.commande.echeance) : '—' }} <span v-if="c.retard" class="badge badge-rouge">En retard</span></td>
            </tr>
            <tr v-if="loading">
              <td colspan="4" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des créances…</td>
            </tr>
            <tr v-else-if="!creances.length">
              <td colspan="4" class="text-center" style="color:var(--vert);padding:24px;"><AppIcon name="check-circle" :size="16" /> Aucune créance en attente</td>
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
import { exporterLignesCSV } from '../../utils/exports';

const alertes = ref({ ruptures: [], faibles: [], total: 0 });
const creances = ref([]);
const loading = ref(true);

async function exporterAlertes() {
  exporterLignesCSV('alertes-stock', [
    ...(alertes.value.ruptures || []).map((p) => ({ ...p, niveau: 'Rupture' })),
    ...(alertes.value.faibles || []).map((p) => ({ ...p, niveau: 'Stock faible' })),
  ], ['nom', 'categorie', 'stock', 'seuilAlerte', 'niveau']);
}

async function exporterCreances() {
  exporterLignesCSV('alertes-creances', creances.value, ['clientNom', 'commande', 'reste', 'retard']);
}

onMounted(async () => {
  loading.value = true;
  try {
    const [a, c] = await Promise.all([
      api.get('/produits/alertes'),
      api.get('/finances/creances'),
    ]);
    alertes.value = a.data || { ruptures: [], faibles: [], total: 0 };
    creances.value = c.data || [];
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
