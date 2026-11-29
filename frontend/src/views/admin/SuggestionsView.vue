<template>
  <div>
    <h1 class="text-2xl font-bold text-gray-800 mb-6">Suggestions intelligentes</h1>
    <div v-if="loading" class="text-center py-12 text-gray-500">Chargement...</div>
    <div v-else class="space-y-6">
      <!-- Réapprovisionnement -->
      <div class="bg-white rounded-xl shadow p-6">
        <h2 class="text-lg font-semibold text-gray-800 mb-4">📦 Suggestions de réapprovisionnement</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-gray-50">
              <tr class="text-left text-gray-500">
                <th class="px-4 py-3">Produit</th>
                <th class="px-4 py-3">Stock dispo</th>
                <th class="px-4 py-3">Ventes/jour</th>
                <th class="px-4 py-3">Jours restants</th>
                <th class="px-4 py-3">Qté à commander</th>
                <th class="px-4 py-3">Coût estimé</th>
                <th class="px-4 py-3">Priorité</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in reappro" :key="s.produit.id" class="border-b border-gray-100">
                <td class="px-4 py-3 font-medium">{{ s.produit.nom }}</td>
                <td class="px-4 py-3">{{ s.stockDisponible }}</td>
                <td class="px-4 py-3">{{ s.ventesParJour }}</td>
                <td class="px-4 py-3">{{ s.joursRestants !== null ? s.joursRestants + ' j' : '—' }}</td>
                <td class="px-4 py-3 font-bold text-blue-900">{{ s.qteRecommandee }}</td>
                <td class="px-4 py-3">{{ formatMoney(s.coutEstime) }} FCFA</td>
                <td class="px-4 py-3">
                  <span :class="prioriteClass(s.priorite)" class="px-2 py-1 rounded-full text-xs font-medium">{{ s.priorite }}</span>
                </td>
              </tr>
              <tr v-if="!reappro.length">
                <td colspan="7" class="px-4 py-8 text-center text-gray-400">Aucune suggestion</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Clients à relancer -->
      <div class="bg-white rounded-xl shadow p-6">
        <h2 class="text-lg font-semibold text-gray-800 mb-4">📞 Clients à relancer (commande due)</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-gray-50">
              <tr class="text-left text-gray-500">
                <th class="px-4 py-3">Client</th>
                <th class="px-4 py-3">Dernière commande</th>
                <th class="px-4 py-3">Jours depuis</th>
                <th class="px-4 py-3">Fréquence habituelle</th>
                <th class="px-4 py-3">Panier moyen</th>
                <th class="px-4 py-3">Priorité</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in commandesClients" :key="s.client.id" class="border-b border-gray-100">
                <td class="px-4 py-3 font-medium">{{ s.client.nom }}</td>
                <td class="px-4 py-3">{{ formatDate(s.derniereCommande) }}</td>
                <td class="px-4 py-3">{{ s.joursDepuisDerniere }} j</td>
                <td class="px-4 py-3">{{ s.frequenceHabituelle }} j</td>
                <td class="px-4 py-3">{{ formatMoney(s.panierMoyen) }} FCFA</td>
                <td class="px-4 py-3">
                  <span :class="prioriteClass(s.priorite)" class="px-2 py-1 rounded-full text-xs font-medium">{{ s.priorite }}</span>
                </td>
              </tr>
              <tr v-if="!commandesClients.length">
                <td colspan="6" class="px-4 py-8 text-center text-gray-400">Aucun client à relancer</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Clients à risque -->
      <div class="bg-white rounded-xl shadow p-6">
        <h2 class="text-lg font-semibold text-gray-800 mb-4">⚠️ Clients à risque (baisse d'activité)</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-gray-50">
              <tr class="text-left text-gray-500">
                <th class="px-4 py-3">Client</th>
                <th class="px-4 py-3">CA 30 derniers j</th>
                <th class="px-4 py-3">CA 30-60 j</th>
                <th class="px-4 py-3">Baisse</th>
                <th class="px-4 py-3">Priorité</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in clientsARisque" :key="s.client.id" class="border-b border-gray-100">
                <td class="px-4 py-3 font-medium">{{ s.client.nom }}</td>
                <td class="px-4 py-3">{{ formatMoney(s.caRecent) }} FCFA</td>
                <td class="px-4 py-3">{{ formatMoney(s.caPrecedent) }} FCFA</td>
                <td class="px-4 py-3 text-red-600 font-bold">-{{ s.baisse }}%</td>
                <td class="px-4 py-3">
                  <span :class="prioriteClass(s.priorite)" class="px-2 py-1 rounded-full text-xs font-medium">{{ s.priorite }}</span>
                </td>
              </tr>
              <tr v-if="!clientsARisque.length">
                <td colspan="5" class="px-4 py-8 text-center text-gray-400">Aucun client à risque détecté</td>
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
import api from '../../services/api';

const reappro = ref([]);
const commandesClients = ref([]);
const clientsARisque = ref([]);
const loading = ref(true);

onMounted(async () => {
  loading.value = true;
  try {
    const [r, c, a] = await Promise.all([
      api.get('/suggestions/reapprovisionnement'),
      api.get('/suggestions/commandes-clients'),
      api.get('/suggestions/clients-a-risque'),
    ]);
    reappro.value = r.data || [];
    commandesClients.value = c.data || [];
    clientsARisque.value = a.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
function prioriteClass(p) {
  const map = { critique: 'bg-red-100 text-red-700', haute: 'bg-orange-100 text-orange-700', moyenne: 'bg-yellow-100 text-yellow-700', faible: 'bg-gray-100 text-gray-700' };
  return map[p] || 'bg-gray-100 text-gray-700';
}
</script>
