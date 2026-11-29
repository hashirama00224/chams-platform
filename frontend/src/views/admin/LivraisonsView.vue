<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-800 mb-6">Livraisons</h1>
    <div v-if="loading" class="text-center py-12 text-gray-500">Chargement...</div>
    <div v-else class="bg-white rounded-xl shadow overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-gray-50">
          <tr class="text-left text-gray-500">
            <th class="px-4 py-3">N°</th>
            <th class="px-4 py-3">Date</th>
            <th class="px-4 py-3">Total</th>
            <th class="px-4 py-3">Commission</th>
            <th class="px-4 py-3">Statut</th>
            <th class="px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in livraisons" :key="l.id" class="border-b border-gray-100 hover:bg-gray-50">
            <td class="px-4 py-3 font-medium">{{ l.num }}</td>
            <td class="px-4 py-3">{{ formatDate(l.date) }}</td>
            <td class="px-4 py-3">{{ formatMoney(l.total) }} FCFA</td>
            <td class="px-4 py-3">{{ formatMoney(l.commission) }} FCFA</td>
            <td class="px-4 py-3">{{ l.statut }}</td>
            <td class="px-4 py-3">
              <button v-if="l.statut !== 'TERMINEE'" @click="terminer(l.id)" class="text-green-600 hover:underline text-xs">Terminer</button>
            </td>
          </tr>
          <tr v-if="!livraisons.length">
            <td colspan="6" class="px-4 py-8 text-center text-gray-400">Aucune livraison</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';

const livraisons = ref([]);
const loading = ref(true);

onMounted(loadLivraisons);

async function loadLivraisons() {
  loading.value = true;
  try {
    const { data } = await api.get('/livraisons?limit=100');
    livraisons.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
}

async function terminer(id) {
  try {
    await api.patch(`/livraisons/${id}/terminer`);
    loadLivraisons();
  } catch (err) { console.error(err); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
