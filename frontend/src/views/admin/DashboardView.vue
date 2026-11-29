<template>
  <div>
    <div class="kpi-grid">
      <div class="kpi bleu">
        <div class="kpi-label">Clients</div>
        <div class="kpi-val">{{ stats.clients }}</div>
        <div class="kpi-icon">🏪</div>
      </div>
      <div class="kpi vert">
        <div class="kpi-label">Produits</div>
        <div class="kpi-val">{{ stats.produits }}</div>
        <div class="kpi-icon">📦</div>
      </div>
      <div class="kpi or">
        <div class="kpi-label">Commandes</div>
        <div class="kpi-val">{{ stats.commandes }}</div>
        <div class="kpi-icon">🛒</div>
      </div>
      <div class="kpi" style="border-left:4px solid #C62828;">
        <div class="kpi-label">Alertes stock</div>
        <div class="kpi-val" style="color:#C62828;">{{ stats.alertes }}</div>
        <div class="kpi-icon">⚠️</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="panel">
        <div class="panel-head"><h3>📋 Actions rapides</h3></div>
        <div class="panel-body gap-8" style="display:flex; flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" @click="$router.push('/admin/clients')">Gérer les clients</button>
          <button class="btn btn-primary btn-sm" @click="$router.push('/admin/produits')">Gérer le stock</button>
          <button class="btn btn-primary btn-sm" @click="$router.push('/admin/commandes')">Gérer les commandes</button>
          <button class="btn btn-danger btn-sm" @click="$router.push('/admin/alertes')">Voir les alertes</button>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3>📊 Bienvenue</h3></div>
        <div class="panel-body">
          <p style="color:var(--texte-sec); font-size:13px;">
            Bienvenue dans l'interface d'administration de Chams Entreprise Groups.
            Utilisez le menu de gauche pour naviguer entre les modules.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api from '../../services/api';

const router = useRouter();
const stats = ref({ clients: 0, produits: 0, commandes: 0, alertes: 0 });
const loading = ref(true);

onMounted(async () => {
  try {
    const [clients, produits, commandes, alertes] = await Promise.all([
      api.get('/clients?limit=1'),
      api.get('/produits?limit=1'),
      api.get('/commandes?limit=1'),
      api.get('/produits/alertes'),
    ]);
    stats.value.clients = clients.data.meta?.total || 0;
    stats.value.produits = produits.data.meta?.total || 0;
    stats.value.commandes = commandes.data.meta?.total || 0;
    stats.value.alertes = alertes.data.total || 0;
  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
  }
});
</script>
