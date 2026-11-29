<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-800 mb-6">Fournisseurs</h1>
    <div v-if="loading" class="text-center py-12 text-gray-500">Chargement...</div>
    <div v-else class="bg-white rounded-xl shadow overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-gray-50">
          <tr class="text-left text-gray-500">
            <th class="px-4 py-3">Nom</th>
            <th class="px-4 py-3">Contact</th>
            <th class="px-4 py-3">Téléphone</th>
            <th class="px-4 py-3">Email</th>
            <th class="px-4 py-3">Délai livraison</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in fournisseurs" :key="f.id" class="border-b border-gray-100 hover:bg-gray-50">
            <td class="px-4 py-3 font-medium">{{ f.nom }}</td>
            <td class="px-4 py-3">{{ f.contact || '—' }}</td>
            <td class="px-4 py-3">{{ f.tel || '—' }}</td>
            <td class="px-4 py-3">{{ f.email || '—' }}</td>
            <td class="px-4 py-3">{{ f.delaiLivraison ? f.delaiLivraison + ' j' : '—' }}</td>
          </tr>
          <tr v-if="!fournisseurs.length">
            <td colspan="5" class="px-4 py-8 text-center text-gray-400">Aucun fournisseur</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';

const fournisseurs = ref([]);
const loading = ref(true);

onMounted(async () => {
  loading.value = true;
  try {
    const { data } = await api.get('/fournisseurs?limit=100');
    fournisseurs.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});
</script>
