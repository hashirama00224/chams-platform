<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher un achat..." v-model="search" />
      <div class="row">
        <button class="btn btn-ghost" @click="exporterAchats" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button v-if="peutCreer" class="btn btn-nouveau" @click="openForm()"><AppIcon name="plus" :size="15" /> Nouvel achat</button>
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
            <td>
              <div class="gap-8">
                <button
                  class="btn btn-ghost btn-sm"
                  title="Imprimer le bon (réception ou commande fournisseur)"
                  @click="imprimerAchat(a)"
                >
                  <AppIcon name="printer" :size="15" /> Imprimer
                </button>
                <button v-if="peutSupprimer" class="btn btn-delete btn-sm" @click="deleteAchat(a.id)">Supprimer</button>
              </div>
            </td>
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

    <!-- Modal nouvel achat -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head">
          <h3><AppIcon name="package" :size="16" /> Nouvel achat</h3>
          <button class="close-btn" aria-label="Fermer" @click="closeForm()"><AppIcon name="x" :size="18" /></button>
        </div>
        <div class="modal-body">
          <div v-if="formError" class="alert alert-rouge" style="margin-bottom:14px;"><AppIcon name="alert-triangle" :size="16" /> {{ formError }}</div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">1</span> Informations générales</div>
            <div class="form-grid form-grid-2">
              <div class="form-group">
                <label>Date *</label>
                <input type="date" v-model="form.date">
              </div>
              <div class="form-group">
                <label>Fournisseur</label>
                <select v-model="form.fournisseurId">
                  <option value="">Sans fournisseur</option>
                  <option v-for="f in fournisseurs" :key="f.id" :value="f.id">{{ f.nom }}</option>
                </select>
              </div>
              <div class="form-group">
                <label>Mode de paiement</label>
                <select v-model="form.modePaiement">
                  <option value="ESPECES">Espèces</option>
                  <option value="ORANGE_MONEY">Orange Money</option>
                  <option value="WAVE">Wave</option>
                  <option value="MTN_MONEY">MTN Money</option>
                  <option value="VIREMENT">Virement</option>
                  <option value="CREDIT">Crédit</option>
                  <option value="CHEQUE">Chèque</option>
                </select>
              </div>
              <div class="form-group">
                <label>Total</label>
                <input type="text" :value="formatMoney(totalAchat) + ' FCFA'" readonly style="font-weight:700;">
              </div>
            </div>
            <div class="form-group" style="margin-top:10px;">
              <label>Notes</label>
              <textarea v-model="form.notes" placeholder="Notes internes sur cet achat..."></textarea>
            </div>
          </div>

          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">2</span> Produits achetés</div>
            <div v-for="(l, i) in form.lignes" :key="i" class="form-grid form-grid-2" style="align-items:end;margin-bottom:10px;">
              <div class="form-group" style="grid-column:1/-1;">
                <label>Produit *</label>
                <select v-model="l.produitId" @change="selectProduitAchat(i)">
                  <option value="">— Choisir un produit —</option>
                  <option v-for="p in produits" :key="p.id" :value="p.id">{{ p.nom }}</option>
                </select>
              </div>
              <div class="form-group">
                <label>Quantité *</label>
                <input type="number" v-model.number="l.qte" min="1">
              </div>
              <div class="form-group">
                <label>Prix unitaire (FCFA) *</label>
                <input type="number" v-model.number="l.prixUnit" min="0">
              </div>
              <div class="form-group" style="grid-column:1/-1;">
                <button type="button" class="btn btn-delete btn-sm" @click="removeLigne(i)">
                  <AppIcon name="trash" :size="14" /> Retirer ce produit
                </button>
              </div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" @click="addLigne()">
              <AppIcon name="plus" :size="14" /> Ajouter un produit
            </button>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()" :disabled="saving">Annuler</button>
          <button class="btn btn-nouveau" @click="saveAchat()" :disabled="saving">
            <AppIcon :name="saving ? 'clock' : 'save'" :size="15" />
            {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { imprimerDocument } from '../../utils/documents';
import { construireDocumentAchat, titreDocumentAchat } from '../../utils/documentsAchat';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutCreer = computed(() => can(role.value, 'achats.create'));
const peutSupprimer = computed(() => can(role.value, 'achats.delete'));

const achats = ref([]);
const produits = ref([]);
const fournisseurs = ref([]);
const entreprise = ref({});
const loading = ref(true);
const { toast } = useToast();
const { confirm } = useConfirm();
const showForm = ref(false);
const saving = ref(false);
const formError = ref('');
const search = ref('');
const form = ref({ date: new Date().toISOString().split('T')[0], fournisseurId: '', modePaiement: 'ESPECES', notes: '', lignes: [] });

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
    const [a, p, f] = await Promise.all([
      api.get('/achats?limit=100'),
      api.get('/produits?limit=200'),
      api.get('/fournisseurs?limit=100'),
    ]);
    achats.value = a.data.data || [];
    produits.value = p.data.data || [];
    fournisseurs.value = f.data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
  try {
    const { data } = await api.get('/parametres');
    entreprise.value = data || {};
  } catch {
    /* paramètres optionnels pour l'en-tête des documents */
  }
});

// L'ouverture de la fenêtre d'impression doit rester synchrone avec le clic
// (sinon le navigateur peut bloquer le pop-up). L'achat de la liste contient
// déjà les lignes et le fournisseur nécessaires au document.
function imprimerAchat(a) {
  if (!a?.id) return;
  try {
    imprimerDocument(construireDocumentAchat(a, entreprise.value), titreDocumentAchat(a));
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: "Impossible de préparer le document d'achat." });
  }
}

function openForm() {
  formError.value = '';
  form.value = {
    date: new Date().toISOString().split('T')[0],
    fournisseurId: '',
    modePaiement: 'ESPECES',
    notes: '',
    lignes: [{ produitId: '', qte: 1, prixUnit: 0 }],
  };
  showForm.value = true;
}

function closeForm() { showForm.value = false; formError.value = ''; }

function addLigne() {
  form.value.lignes.push({ produitId: '', qte: 1, prixUnit: 0 });
}

function removeLigne(i) { form.value.lignes.splice(i, 1); }

function selectProduitAchat(i) {
  const p = produits.value.find(x => x.id === form.value.lignes[i].produitId);
  if (p) form.value.lignes[i].prixUnit = p.prixAchatFacture || p.prixAchat;
}

async function saveAchat() {
  if (saving.value) return;
  formError.value = '';
  const lignesValides = form.value.lignes.filter(l => l.produitId && Number(l.qte) > 0);
  if (!form.value.date || !lignesValides.length) {
    formError.value = 'Veuillez renseigner la date et ajouter au moins un produit avec une quantité valide.';
    return;
  }
  saving.value = true;
  try {
    const lignes = lignesValides.map(l => {
      const p = produits.value.find(x => x.id === l.produitId);
      return {
        produitId: l.produitId,
        produitNom: p?.nom || '',
        qte: Math.round(Number(l.qte)),
        prixUnit: Math.max(0, Number(l.prixUnit) || 0),
      };
    });
    await api.post('/achats', {
      date: form.value.date,
      fournisseurId: form.value.fournisseurId || null,
      lignes,
      total: totalAchat.value,
      modePaiement: form.value.modePaiement,
      notes: form.value.notes,
    });
    closeForm();
    const { data } = await api.get('/achats?limit=100');
    achats.value = data.data || [];
  } catch (err) {
    console.error(err);
    formError.value = err.response?.data?.message || 'Erreur lors de l’enregistrement de l’achat.';
  } finally {
    saving.value = false;
  }
}

async function deleteAchat(id) {
  const ok = await confirm({ message: 'Supprimer cet achat ?', danger: true });
  if (!ok) return;
  try {
    await api.delete(`/achats/${id}`);
    const { data } = await api.get('/achats?limit=100');
    achats.value = data.data || [];
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: err.response?.data?.message || 'Erreur lors de la suppression.' });
  }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
