<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <input class="search-bar" placeholder="Rechercher un achat..." v-model="search" />
      <button class="btn btn-nouveau" @click="openForm()">Nouvel achat</button>
    </div>
    <div class="panel">
      <table>
        <thead><tr><th>Date</th><th>Fournisseur</th><th>Produits</th><th>Total</th><th>Mode paiement</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="a in filteredAchats" :key="a.id">
            <td>{{ formatDate(a.date) }}</td>
            <td><strong>{{ a.fournisseur?.nom || '—' }}</strong></td>
            <td style="font-size:12px;color:var(--texte-sec);">{{ (a.lignes || []).map(l => l.produitNom + ' x' + l.qte).join(', ') }}</td>
            <td><strong>{{ formatMoney(a.total) }} FCFA</strong></td>
            <td><span class="badge badge-bleu">{{ a.modePaiement }}</span></td>
            <td><button class="btn btn-delete btn-sm" @click="deleteAchat(a.id)">Supprimer</button></td>
          </tr>
          <tr v-if="!filteredAchats.length">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun achat enregistre</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';

const achats = ref([]);
const produits = ref([]);
const loading = ref(true);
const showForm = ref(false);
const search = ref('');
const form = ref({ date: new Date().toISOString().split('T')[0], fournisseur: '', modePaiement: 'Especes', notes: '', lignes: [] });

const filteredAchats = computed(() => {
  if (!search.value) return achats.value;
  const q = search.value.toLowerCase();
  return achats.value.filter(a => (a.fournisseur?.nom || '').toLowerCase().includes(q));
});

const totalAchat = computed(() => form.value.lignes.reduce((s, l) => s + (l.qte || 0) * (l.prixUnit || 0), 0));

onMounted(async () => {
  loading.value = true;
  try {
    const [a, p] = await Promise.all([
      api.get('/achats?limit=100'),
      api.get('/produits?limit=200'),
    ]);
    achats.value = a.data.data || [];
    produits.value = p.data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});

function openForm() {
  form.value = { date: new Date().toISOString().split('T')[0], fournisseur: '', modePaiement: 'Especes', notes: '', lignes: [] };
  showForm.value = true;
}

function closeForm() { showForm.value = false; }

function addLigne() {
  form.value.lignes.push({ produitId: '', qte: 1, prixUnit: 0 });
}

function removeLigne(i) { form.value.lignes.splice(i, 1); }

function selectProduitAchat(i) {
  const p = produits.value.find(x => x.id === form.value.lignes[i].produitId);
  if (p) form.value.lignes[i].prixUnit = p.prixAchatFacture || p.prixAchat;
}

async function saveAchat() {
  const lignesValides = form.value.lignes.filter(l => l.produitId);
  if (!form.value.date || !form.value.fournisseur || !lignesValides.length) {
    alert('Veuillez remplir la date, le fournisseur et ajouter au moins un produit.');
    return;
  }
  try {
    const lignes = lignesValides.map(l => {
      const p = produits.value.find(x => x.id === l.produitId);
      return { produitId: l.produitId, produitNom: p?.nom || '', qte: l.qte, prixUnit: l.prixUnit };
    });
    await api.post('/achats', {
      tenantId: 'a5ad29c1-70e3-4cd8-b543-fe057b5ce9ec',
      date: form.value.date,
      fournisseur: form.value.fournisseur,
      lignes,
      total: totalAchat.value,
      modePaiement: form.value.modePaiement,
      notes: form.value.notes,
    });
    closeForm();
    const { data } = await api.get('/achats?limit=100');
    achats.value = data.data || [];
  } catch (err) { console.error(err); alert(err.response?.data?.message || 'Erreur'); }
}

async function deleteAchat(id) {
  if (!confirm('Supprimer cet achat ?')) return;
  try { await api.delete(`/achats/${id}`); const { data } = await api.get('/achats?limit=100'); achats.value = data.data || []; } catch (err) { console.error(err); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
