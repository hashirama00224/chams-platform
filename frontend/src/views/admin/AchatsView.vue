<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher un achat..." v-model="search" />
      <div class="row">
        <button class="btn btn-ghost" @click="exporterAchats" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button class="btn btn-nouveau" @click="openForm()">Nouvel achat</button>
      </div>
    </div>
    <div class="panel">
      <table>
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'fournisseur' }" @click="toggleSort('fournisseur')">Fournisseur <AppIcon v-if="sortKey === 'fournisseur'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'produits' }" @click="toggleSort('produits')">Produits <AppIcon v-if="sortKey === 'produits'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'total' }" @click="toggleSort('total')">Total <AppIcon v-if="sortKey === 'total'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'modePaiement' }" @click="toggleSort('modePaiement')">Mode paiement <AppIcon v-if="sortKey === 'modePaiement'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in sortedAchats" :key="a.id">
            <td>{{ formatDate(a.date) }}</td>
            <td><strong>{{ a.fournisseur?.nom || '—' }}</strong></td>
            <td style="font-size:12px;color:var(--texte-sec);">{{ (a.lignes || []).map(l => l.produitNom + ' x' + l.qte).join(', ') }}</td>
            <td><strong>{{ formatMoney(a.total) }} FCFA</strong></td>
            <td><span class="badge badge-bleu">{{ a.modePaiement }}</span></td>
            <td><button class="btn btn-delete btn-sm" @click="deleteAchat(a.id)">Supprimer</button></td>
          </tr>
          <tr v-if="loading">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des achats...</td>
          </tr>
          <tr v-else-if="!sortedAchats.length">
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
import AppIcon from '../../components/common/AppIcon.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';

const achats = ref([]);
const produits = ref([]);
const loading = ref(true);
const { toast } = useToast();
const { confirm } = useConfirm();
const showForm = ref(false);
const search = ref('');
const form = ref({ date: new Date().toISOString().split('T')[0], fournisseur: '', modePaiement: 'Especes', notes: '', lignes: [] });

const filteredAchats = computed(() => {
  if (!search.value) return achats.value;
  const q = search.value.toLowerCase();
  return achats.value.filter(a => (a.fournisseur?.nom || '').toLowerCase().includes(q));
});

const totalAchat = computed(() => form.value.lignes.reduce((s, l) => s + (l.qte || 0) * (l.prixUnit || 0), 0));

const achatsColumns = {
  date: (a) => a?.date,
  fournisseur: (a) => a?.fournisseur?.nom,
  produits: (a) => (a?.lignes || []).map((l) => l?.produitNom).join(', '),
  total: (a) => a?.total,
  modePaiement: (a) => a?.modePaiement,
};
const { sortKey, sortDir, toggleSort, sorted: sortedAchats } = useTableSort(filteredAchats, achatsColumns);

async function exporterAchats() {
  exporterLignesCSV('achats', sortedAchats.value, ['id', 'date', 'fournisseur', 'produits', 'total', 'modePaiement']);
}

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
    toast({ type: 'warning', message: 'Veuillez remplir la date, le fournisseur et ajouter au moins un produit.' });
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
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

async function deleteAchat(id) {
  const ok = await confirm({ message: 'Supprimer cet achat ?', danger: true });
  if (!ok) return;
  try { await api.delete(`/achats/${id}`); const { data } = await api.get('/achats?limit=100'); achats.value = data.data || []; } catch (err) { console.error(err); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
