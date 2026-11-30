<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <input class="search-bar" placeholder="🔍 Rechercher un point de vente..." v-model="search" @input="filterClients">
      <button class="btn btn-nouveau" @click="openForm()">＋ Nouveau point de vente</button>
    </div>
    <div class="panel">
      <table id="tbl-clients">
        <thead><tr><th>Nom</th><th>Type</th><th>Quartier</th><th>Contact</th><th>CA total</th><th>Dernier achat</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="c in filteredClients" :key="c.id">
            <td><strong>{{ c.nom }}</strong></td>
            <td><span class="badge badge-bleu">{{ c.type }}</span></td>
            <td>{{ c.quartier || '' }} {{ c.commune ? '- ' + c.commune : '' }}</td>
            <td>{{ c.tel || '—' }}</td>
            <td><strong>{{ formatMoney(c.caTotal) }} FCFA</strong></td>
            <td>{{ c.lastPurchase ? formatDate(c.lastPurchase) : '—' }}</td>
            <td class="gap-8">
              <button class="btn btn-edit btn-sm" @click="editClient(c)">✏️ Modifier</button>
              <button class="btn btn-delete btn-sm" @click="deleteClient(c.id)">🗑 Supprimer</button>
            </td>
          </tr>
          <tr v-if="!filteredClients.length">
            <td colspan="7" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun point de vente enregistré</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head"><h3>{{ editing ? '✏️ Modifier' : '🏪 Nouveau point de vente' }}</h3><button class="close-btn" @click="closeForm()">✕</button></div>
        <div class="modal-body">
          <div class="form-grid form-grid-2">
            <div class="form-group"><label>Nom *</label><input type="text" v-model="form.nom" placeholder="Ex: Pharmacie Cocody Centre"></div>
            <div class="form-group"><label>Type *</label>
              <select v-model="form.type"><option>Pharmacie</option><option>Salon de coiffure</option><option>Superette</option><option>Clinique</option><option>Grossiste</option><option>Particulier</option><option>Autre</option></select></div>
            <div class="form-group"><label>Quartier</label><input type="text" v-model="form.quartier" placeholder="Ex: Cocody Riviera"></div>
            <div class="form-group"><label>Commune</label>
              <select v-model="form.commune"><option>Cocody</option><option>Plateau</option><option>Yopougon</option><option>Marcory</option><option>Treichville</option><option>Adjamé</option><option>Abobo</option><option>Koumassi</option><option>Port-Bouet</option><option>Autre</option></select></div>
            <div class="form-group"><label>Contact (WhatsApp)</label><input type="tel" v-model="form.tel" placeholder="+225 07..."></div>
            <div class="form-group"><label>Responsable</label><input type="text" v-model="form.responsable" placeholder="Nom du responsable"></div>
          </div>
          <div class="form-group" style="margin-top:10px;"><label>Adresse complète</label><textarea v-model="form.adresse" placeholder="Adresse détaillée..."></textarea></div>
          <div class="form-group" style="margin-top:10px;"><label>📝 Notes / Mémos</label><textarea v-model="form.notes" placeholder="Ex: Préfère être contacté le matin." style="border-color:var(--or);"></textarea></div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()">Annuler</button>
          <button class="btn btn-nouveau" @click="saveClient()">💾 Enregistrer</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';

const clients = ref([]);
const loading = ref(true);
const showForm = ref(false);
const editing = ref(null);
const search = ref('');
const form = ref({ nom: '', type: 'Pharmacie', quartier: '', commune: 'Cocody', tel: '', responsable: '', adresse: '', notes: '' });

const filteredClients = computed(() => {
  if (!search.value) return clients.value;
  const q = search.value.toLowerCase();
  return clients.value.filter(c => (c.nom || '').toLowerCase().includes(q) || (c.type || '').toLowerCase().includes(q) || (c.quartier || '').toLowerCase().includes(q));
});

onMounted(loadClients);

async function loadClients() {
  loading.value = true;
  try {
    const { data } = await api.get('/clients?limit=100');
    clients.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
}

function openForm() {
  editing.value = null;
  form.value = { nom: '', type: 'Pharmacie', quartier: '', commune: 'Cocody', tel: '', responsable: '', adresse: '', notes: '' };
  showForm.value = true;
}

function editClient(c) {
  editing.value = c.id;
  form.value = { ...c };
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
  editing.value = null;
}

async function saveClient() {
  try {
    if (editing.value) {
      await api.patch(`/clients/${editing.value}`, form.value);
    } else {
      await api.post('/clients', form.value);
    }
    closeForm();
    loadClients();
  } catch (err) { console.error(err); alert(err.response?.data?.message || 'Erreur'); }
}

async function deleteClient(id) {
  if (!confirm('Supprimer ce point de vente ?')) return;
  try {
    await api.delete(`/clients/${id}`);
    loadClients();
  } catch (err) { console.error(err); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
