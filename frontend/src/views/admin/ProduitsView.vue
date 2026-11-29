<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <input class="search-bar" placeholder="🔍 Rechercher un produit..." v-model="search" @input="filterProduits">
      <button class="btn btn-primary" @click="$router.push('/admin/produits/new')">＋ Nouveau produit</button>
    </div>
    <div id="stock-alerts-box" style="margin-bottom:16px;">
      <div v-for="p in alertes.ruptures" :key="'r'+p.id" class="alert alert-rouge">⚠️ <strong>{{ p.nom }}</strong> : rupture de stock</div>
      <div v-for="p in alertes.faibles" :key="'f'+p.id" class="alert alert-or">⚠️ <strong>{{ p.nom }}</strong> : stock faible ({{ p.stock }} restant(s))</div>
    </div>
    <div class="panel">
      <table id="tbl-stock">
        <thead><tr><th>Produit</th><th>Catégorie</th><th>Prix achat</th><th>Prix vente</th><th>Marge</th><th>Stock</th><th>Seuil alerte</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="p in filteredProduits" :key="p.id">
            <td><strong>{{ p.nom }}</strong><br><small style="color:var(--texte-sec);">{{ p.ref }}</small></td>
            <td><span class="badge badge-bleu">{{ p.categorie }}</span></td>
            <td>{{ formatMoney(p.prixAchat) }} FCFA</td>
            <td><strong>{{ formatMoney(p.prixVente) }} FCFA</strong></td>
            <td><span style="font-weight:700;color:var(--vert);">{{ p.marge }}%</span></td>
            <td>
              <span style="font-weight:700;" :style="{ color: p.stock <= p.seuilAlerte ? 'var(--rouge)' : 'var(--vert)' }">{{ p.stock }}</span>
            </td>
            <td>{{ p.seuilAlerte }}</td>
            <td class="gap-8">
              <button class="btn btn-ghost btn-sm" @click="editProduit(p)">✏️</button>
              <button class="btn btn-danger btn-sm" @click="deleteProduit(p.id)">🗑</button>
            </td>
          </tr>
          <tr v-if="!filteredProduits.length">
            <td colspan="8" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun produit enregistré</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';

const produits = ref([]);
const alertes = ref({ ruptures: [], faibles: [], total: 0 });
const loading = ref(true);
const search = ref('');

const filteredProduits = computed(() => {
  if (!search.value) return produits.value;
  const q = search.value.toLowerCase();
  return produits.value.filter(p => (p.nom || '').toLowerCase().includes(q) || (p.categorie || '').toLowerCase().includes(q) || (p.ref || '').toLowerCase().includes(q));
});

onMounted(loadProduits);

async function loadProduits() {
  loading.value = true;
  try {
    const [prodRes, alertRes] = await Promise.all([
      api.get('/produits?limit=200'),
      api.get('/produits/alertes'),
    ]);
    produits.value = prodRes.data.data || [];
    alertes.value = alertRes.data || { ruptures: [], faibles: [], total: 0 };
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
}

function editProduit(p) { console.log('Edit', p.id); }
async function deleteProduit(id) {
  if (!confirm('Supprimer ce produit ?')) return;
  try { await api.delete(`/produits/${id}`); loadProduits(); } catch (err) { console.error(err); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
</script>
