<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-800 mb-6">Approvisionnements</h1>
    <div v-if="loading" class="text-center py-12 text-gray-500">Chargement...</div>
    <div v-else class="bg-white rounded-xl shadow overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-gray-50">
          <tr class="text-left text-gray-500">
            <th class="px-4 py-3">Date</th>
            <th class="px-4 py-3">Fournisseur</th>
            <th class="px-4 py-3">Produits</th>
            <th class="px-4 py-3">Total</th>
            <th class="px-4 py-3">Mode paiement</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in achats" :key="a.id" class="border-b border-gray-100 hover:bg-gray-50">
            <td class="px-4 py-3">{{ formatDate(a.date) }}</td>
            <td class="px-4 py-3 font-medium">{{ a.fournisseur?.nom || '—' }}</td>
            <td class="px-4 py-3 text-xs text-gray-500">{{ (a.lignes || []).map(l => l.produitNom + '×' + l.qte).join(', ') }}</td>
            <td class="px-4 py-3">{{ formatMoney(a.total) }} FCFA</td>
            <td class="px-4 py-3">{{ a.modePaiement }}</td>
          </tr>
          <tr v-if="!achats.length">
            <td colspan="5" class="px-4 py-8 text-center text-gray-400">Aucun achat</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';

const achats = ref([]);
const loading = ref(true);

onMounted(async () => {
  loading.value = true;
  try {
    const { data } = await api.get('/achats?limit=100');
    achats.value = data.data || [];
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
