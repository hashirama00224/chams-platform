<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <input class="search-bar" placeholder="🔍 Rechercher un achat..." v-model="search" @input="filterAchats">
      <button class="btn btn-primary" @click="openForm()">＋ Nouvel achat</button>
    </div>
    <div class="panel">
      <table>
        <thead><tr><th>Date</th><th>Fournisseur</th><th>Produits</th><th>Total</th><th>Mode paiement</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="a in filteredAchats" :key="a.id">
            <td>{{ formatDate(a.date) }}</td>
            <td><strong>{{ a.fournisseur?.nom || '—' }}</strong></td>
            <td style="font-size:12px;color:var(--texte-sec);">{{ (a.lignes || []).map(l => l.produitNom + '×' + l.qte).join(', ') }}</td>
            <td><strong>{{ formatMoney(a.total) }} FCFA</strong></td>
            <td><span class="badge badge-bleu">{{ a.modePaiement }}</span></td>
            <td class="gap-8">
              <button class="btn btn-danger btn-sm" @click="deleteAchat(a.id)">🗑</button>
            </td>
          </tr>
          <tr v-if="!filteredAchats.length">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun achat enregistré</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal achat -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head"><h3>🛍️ Nouvel achat fournisseur</h3><button class="close-btn" @click="closeForm()">✕</button></div>
        <div class="modal-body">
          <div class="form-grid form-grid-2">
            <div class="form-group"><label>Date *</label><input type="date" v-model="form.date"></div>
            <div class="form-group"><label>Fournisseur *</label><input type="text" v-model="form.fournisseur" placeholder="Nom du fournisseur"></div>
          </div>
          <div style="margin-top:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <label style="font-size:12px;font-weight:600;color:var(--texte-sec);">Produits achetés</label>
              <button class="btn btn-ghost btn-sm" @click="addLigne()">＋ Ajouter</button>
            </div>
            <div v-for="(ligne, i) in form.lignes" :key="i" style="display:grid;grid-template-columns:1fr 80px 120px 30px;gap:8px;align-items:end;margin-bottom:8px;">
              <select v-model="ligne.produitId" @change="selectProduitAchat(i)" style="width:100%;padding:8px;border:1.5px solid #CFD8DC;border-radius:7px;font-size:13px;">
                <option value="">-- Produit --</option>
                <option v-for="p in produits" :key="p.id" :value="p.id">{{ p.nom }}</option>
              </select>
              <input type="number" v-model="ligne.qte" min="1" placeholder="Qté" style="width:100%;padding:8px;border:1.5px solid #CFD8DC;border-radius:7px;font-size:13px;">
              <input type="number" v-model="ligne.prixUnit" placeholder="Prix achat" style="width:100%;padding:8px;border:1.5px solid #CFD8DC;border-radius:7px;font-size:13px;">
              <button @click="removeLigne(i)" style="background:#FFEBEE;color:#C62828;border:none;border-radius:7px;padding:8px;cursor:pointer;font-size:14px;">✕</button>
            </div>
          </div>
          <div style="margin-top:14px;padding:12px;background:var(--bleu-clair);border-radius:8px;">
            <div style="display:flex;justify-content:space-between;font-size:14px;">
              <span style="font-weight:600;">Montant total :</span>
              <span style="font-weight:700;">{{ formatMoney(totalAchat) }} FCFA</span>
            </div>
          </div>
          <div class="form-grid form-grid-2" style="margin-top:14px;">
            <div class="form-group"><label>Mode de paiement</label>
              <select v-model="form.modePaiement"><option>Espèces</option><option>Orange Money</option><option>Wave</option><option>MTN Money</option><option>Virement</option><option>Crédit fournisseur</option></select></div>
            <div class="form-group"><label>Référence / Notes</label><input type="text" v-model="form.notes" placeholder="N° facture..."></div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()">Annuler</button>
          <button class="btn btn-primary" @click="saveAchat()">Enregistrer l'achat</button>
        </div>
      </div>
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
const form = ref({ date: new Date().toISOString().split('T')[0], fournisseur: '', modePaiement: 'Espèces', notes: '', lignes: [] });

const filteredAchats = computed(() => {
  if (!search.value) return achats.value;
  const q = search.value.toLowerCase();
  return achats.value.filter(a => (a.fournisseur?.nom || '').toLowerCase().includes(q) || (a.notes || '').toLowerCase().includes(q));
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
  form.value = { date: new Date().toISOString().split('T')[0], fournisseur: '', modePaiement: 'Espèces', notes: '', lignes: [] };
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
}

function addLigne() {
  form.value.lignes.push({ produitId: '', qte: 1, prixUnit: 0 });
}

function removeLigne(i) {
  form.value.lignes.splice(i, 1);
}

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
    // Reload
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
