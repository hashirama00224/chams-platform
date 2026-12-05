<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <input class="search-bar" placeholder="Rechercher..." v-model="search">
      <button class="btn btn-nouveau" @click="$router.push('/commandes/nouvelle')"><AppIcon name="plus" :size="15" /> Nouvelle commande</button>
    </div>
    <div class="panel">
      <table>
        <thead><tr><th>N°</th><th>Date</th><th>Montant</th><th>Statut</th><th>Paiement</th></tr></thead>
        <tbody>
          <tr v-for="c in filteredCommandes" :key="c.id">
            <td><strong>{{ c.num }}</strong></td>
            <td>{{ formatDate(c.date) }}</td>
            <td>{{ formatMoney(c.total) }} FCFA</td>
            <td><span class="badge" :class="statutBadge(c.statut)">{{ c.statut }}</span></td>
            <td>{{ c.paiementStatut }}</td>
          </tr>
          <tr v-if="!filteredCommandes.length">
            <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune commande</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useAuthStore } from '../../stores/auth';
import { useRouter } from 'vue-router';
import api from '../../services/api';

const auth = useAuthStore();
const router = useRouter();
const commandes = ref([]);
const loading = ref(true);
const search = ref('');

const filteredCommandes = computed(() => {
  if (!search.value) return commandes.value;
  const q = search.value.toLowerCase();
  return commandes.value.filter(c => (c.num || '').toLowerCase().includes(q) || (c.clientNom || '').toLowerCase().includes(q));
});

onMounted(async () => {
  try {
    const clientId = auth.user?.clientId;
    if (clientId) {
      const { data } = await api.get(`/commandes?clientId=${clientId}`);
      commandes.value = data.data || [];
    }
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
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
