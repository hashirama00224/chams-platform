<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <input class="search-bar" placeholder="🔍 Rechercher une commande..." v-model="search" @input="filterCommandes">
      <button class="btn btn-nouveau" @click="alert('Fonctionnalité en cours de développement')">＋ Nouvelle commande</button>
    </div>
    <div class="panel">
      <table id="tbl-cmds">
        <thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Montant</th><th>Paiement</th><th>Statut</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="c in filteredCommandes" :key="c.id">
            <td><strong>{{ c.num }}</strong></td>
            <td>{{ formatDate(c.date) }}</td>
            <td>{{ c.clientNom }}</td>
            <td><strong>{{ formatMoney(c.total) }} FCFA</strong></td>
            <td><span class="badge" :class="paiementBadge(c.paiementStatut)">{{ c.paiementStatut }}</span></td>
            <td><span class="badge" :class="statutBadge(c.statut)">{{ c.statut }}</span></td>
            <td class="gap-8">
              <button class="btn btn-info btn-sm" @click="changeStatut(c.id, 'VALIDEE')" title="Valider">✅ Valider</button>
              <button class="btn btn-view btn-sm" @click="changeStatut(c.id, 'LIVREE')" title="Livrer">🚚 Livrer</button>
              <button class="btn btn-delete btn-sm" @click="changeStatut(c.id, 'ANNULEE')" title="Annuler">❌ Annuler</button>
            </td>
          </tr>
          <tr v-if="!filteredCommandes.length">
            <td colspan="7" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune commande enregistrée</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';

const commandes = ref([]);
const loading = ref(true);
const search = ref('');

const filteredCommandes = computed(() => {
  if (!search.value) return commandes.value;
  const q = search.value.toLowerCase();
  return commandes.value.filter(c => (c.num || '').toLowerCase().includes(q) || (c.clientNom || '').toLowerCase().includes(q));
});

onMounted(loadCommandes);

async function loadCommandes() {
  loading.value = true;
  try {
    const { data } = await api.get('/commandes?limit=100');
    commandes.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
}

async function changeStatut(id, statut) {
  try {
    await api.patch(`/commandes/${id}/statut`, { statut });
    loadCommandes();
  } catch (err) { console.error(err); alert(err.response?.data?.message || 'Erreur'); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
function paiementBadge(s) {
  if (s === 'PAYE_COMPTANT') return 'badge-vert';
  if (s === 'PARTIELLEMENT_PAYE') return 'badge-or';
  return 'badge-rouge';
}
function statutBadge(s) {
  const map = { 'BROUILLON': 'badge-gris', 'EN_ATTENTE_VALIDATION': 'badge-or', 'VALIDEE': 'badge-bleu', 'EN_PREPARATION': 'badge-or', 'PRETE': 'badge-bleu', 'EXPEDIEE': 'badge-bleu', 'LIVREE': 'badge-vert', 'ANNULEE': 'badge-rouge' };
  return map[s] || 'badge-gris';
}
</script>
