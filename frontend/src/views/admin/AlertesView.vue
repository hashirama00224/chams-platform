<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-800 mb-6">Alertes de stock</h1>
    <div v-if="loading" class="text-center py-12 text-gray-500">Chargement...</div>
    <div v-else class="space-y-4">
      <div v-if="alertes.ruptures?.length" class="bg-red-50 border border-red-200 rounded-xl p-6">
        <h2 class="text-lg font-semibold text-red-800 mb-3">🔴 Ruptures de stock ({{ alertes.ruptures.length }})</h2>
        <div v-for="p in alertes.ruptures" :key="p.id" class="py-2 border-b border-red-100 last:border-0">
          <span class="font-medium">{{ p.nom }}</span>
          <span class="text-sm text-red-600 ml-2">Stock: {{ p.stock }}</span>
        </div>
      </div>
      <div v-if="alertes.faibles?.length" class="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
        <h2 class="text-lg font-semibold text-yellow-800 mb-3">🟡 Stock faible ({{ alertes.faibles.length }})</h2>
        <div v-for="p in alertes.faibles" :key="p.id" class="py-2 border-b border-yellow-100 last:border-0">
          <span class="font-medium">{{ p.nom }}</span>
          <span class="text-sm text-yellow-600 ml-2">Stock: {{ p.stock }} / Seuil: {{ p.seuilAlerte }}</span>
        </div>
      </div>
      <div v-if="!alertes.ruptures?.length && !alertes.faibles?.length" class="bg-green-50 border border-green-200 rounded-xl p-6 text-center text-green-800">
        ✅ Aucune alerte de stock
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';

const alertes = ref({ ruptures: [], faibles: [], total: 0 });
const loading = ref(true);

onMounted(async () => {
  loading.value = true;
  try {
    const { data } = await api.get('/produits/alertes');
    alertes.value = data;
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});
</script>
