<template>
  <div>
    <h2 class="section-title">🔔 Centre d'alertes</h2>

    <!-- Alertes stock -->
    <div class="panel">
      <div class="panel-head"><h3>📦 Stock : ruptures et stock faible</h3>
        <button class="btn btn-info btn-sm" @click="$router.push('/admin/produits')">📦 Gérer le stock</button>
      </div>
      <div class="panel-body" style="padding:0;">
        <table>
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
            <tr v-if="!alertes.ruptures?.length && !alertes.faibles?.length">
              <td colspan="5" class="text-center" style="color:var(--vert);padding:24px;">✅ Aucune alerte de stock</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Créances -->
    <div class="panel">
      <div class="panel-head"><h3>💳 Créances à recouvrer</h3>
        <button class="btn btn-info btn-sm" @click="$router.push('/admin/finances')">💰 Voir les finances</button>
      </div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead><tr><th>Client</th><th>Commande</th><th>Reste à payer</th><th>Échéance</th></tr></thead>
          <tbody>
            <tr v-for="c in creances" :key="c.commande.id">
              <td><strong>{{ c.commande.clientNom }}</strong></td>
              <td>{{ c.commande.num }}</td>
              <td style="color:var(--rouge);font-weight:700;">{{ formatMoney(c.reste) }} FCFA</td>
              <td>{{ c.commande.echeance ? formatDate(c.commande.echeance) : '—' }} <span v-if="c.retard" class="badge badge-rouge">En retard</span></td>
            </tr>
            <tr v-if="!creances.length">
              <td colspan="4" class="text-center" style="color:var(--vert);padding:24px;">✅ Aucune créance en attente</td>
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

const alertes = ref({ ruptures: [], faibles: [], total: 0 });
const creances = ref([]);
const loading = ref(true);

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
