<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher un produit..." v-model="search" @input="filterProduits">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterProduits" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button class="btn btn-nouveau" @click="openForm()"><AppIcon name="plus" :size="15" /> Nouveau produit</button>
      </div>
    </div>
    <div v-if="alertes.ruptures.length || alertes.faibles.length" id="stock-alerts-box" class="alert alert-stock" style="align-items:flex-start;">
      <AppIcon name="alert-triangle" :size="16" style="margin-top:2px;" />
      <div>
        <strong>{{ alertes.ruptures.length }} produit(s) en rupture de stock</strong><span v-if="alertes.faibles.length"> · {{ alertes.faibles.length }} en stock faible</span>
        <details class="alert-details">
          <summary>Voir le détail</summary>
          <ul>
            <li v-for="p in alertes.ruptures" :key="'r'+p.id"><strong>{{ p.nom }}</strong> — rupture</li>
            <li v-for="p in alertes.faibles" :key="'f'+p.id"><strong>{{ p.nom }}</strong> — {{ p.stock }} restant(s)</li>
          </ul>
        </details>
      </div>
    </div>
    <div class="panel">
      <table id="tbl-stock" v-if="!loading">
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'nom' }" @click="toggleSort('nom')">Produit <AppIcon v-if="sortKey === 'nom'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'categorie' }" @click="toggleSort('categorie')">Catégorie <AppIcon v-if="sortKey === 'categorie'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Prix achat</th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'prixVente' }" @click="toggleSort('prixVente')">Prix vente <AppIcon v-if="sortKey === 'prixVente'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'marge' }" @click="toggleSort('marge')">Marge <AppIcon v-if="sortKey === 'marge'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'stock' }" @click="toggleSort('stock')">Stock <AppIcon v-if="sortKey === 'stock'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'seuilAlerte' }" @click="toggleSort('seuilAlerte')">Seuil <AppIcon v-if="sortKey === 'seuilAlerte'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in sortedProduits" :key="p.id">
            <td><strong>{{ p.nom }}</strong><br><small style="color:var(--texte-sec);">{{ p.ref }}</small></td>
            <td><span class="badge badge-bleu">{{ p.categorie }}</span></td>
            <td>{{ formatMoney(p.prixAchat) }} FCFA</td>
            <td><strong>{{ formatMoney(p.prixVente) }} FCFA</strong></td>
            <td><span style="font-weight:700;color:var(--c-text);">{{ p.marge }}%</span></td>
            <td>
              <span style="font-weight:700;" :style="{ color: p.stock <= p.seuilAlerte ? 'var(--rouge)' : 'var(--c-text)' }">{{ p.stock }}</span>
              <div style="display:flex;gap:4px;margin-top:4px;">
                <button class="btn btn-ghost btn-sm" @click="updateStock(p, -1)" title="Retirer"><AppIcon name="minus" :size="14" /></button>
                <button class="btn btn-success btn-sm" @click="updateStock(p, 1)" title="Ajouter"><AppIcon name="plus" :size="14" /></button>
              </div>
            </td>
            <td>{{ p.seuilAlerte }}</td>
            <td class="gap-8">
              <button class="btn btn-edit btn-sm" @click="editProduit(p)"><AppIcon name="pencil" :size="15" /> Modifier</button>
              <button class="btn btn-delete btn-sm" @click="deleteProduit(p.id)"><AppIcon name="trash" :size="15" /> Supprimer</button>
            </td>
          </tr>
          <tr v-if="!filteredProduits.length">
            <td colspan="8" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun produit enregistré</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal produit -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head"><h3><AppIcon :name="editing ? 'pencil' : 'package'" :size="16" /> {{ editing ? 'Modifier le produit' : 'Nouveau produit' }}</h3><button class="close-btn" aria-label="Fermer" @click="closeForm()"><AppIcon name="x" :size="18" /></button></div>
        <div class="modal-body">
          <div class="form-grid form-grid-2">
            <div class="form-group" style="grid-column:1/-1;"><label>Nom du produit *</label><input type="text" v-model="form.nom" placeholder="Ex: Déodorant Roll-on Fresh 50ml"></div>
            <div class="form-group"><label>Catégorie</label>
              <select v-model="form.categorie"><option>Déodorant</option><option>Shampooing</option><option>Lait corps</option><option>Parfum / Eau de cologne</option><option>Gel lubrifiant</option><option>Préservatif</option><option>Soin capillaire</option><option>Hygiène intime</option><option>Bain de Bouche</option><option>Savon</option><option>Gel Douche</option><option>Gamme Baby</option><option>Huile de corps</option><option>Produit BIO</option><option>Test de Grossesse</option><option>Autre</option></select></div>
            <div class="form-group"><label>Prix d'achat (FCFA) *</label><input type="number" v-model="form.prixAchat" placeholder="1000"></div>
            <div class="form-group"><label>Prix de vente (FCFA) *</label><input type="number" v-model="form.prixVente" placeholder="1300"></div>
            <div class="form-group"><label>Prix grossiste (FCFA)</label><input type="number" v-model="form.prixGros" placeholder="1200"></div>
            <div class="form-group"><label>Stock actuel</label><input type="number" v-model="form.stock" value="0" min="0"></div>
            <div class="form-group"><label>Seuil d'alerte</label><input type="number" v-model="form.seuilAlerte" value="5" min="0"></div>
            <div class="form-group"><label>Fournisseur</label><input type="text" v-model="form.fournisseur" placeholder="Grossiste CI"></div>
            <div class="form-group"><label>Unité</label><input type="text" v-model="form.unite" placeholder="pièce, flacon..."></div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()">Annuler</button>
          <button class="btn btn-nouveau" @click="saveProduit()"><AppIcon name="save" :size="15" /> Enregistrer</button>
        </div>
      </div>
    </div>

    <!-- Modale d'ajustement de stock (remplace le prompt natif) -->
    <div v-if="stockModal.show" class="modal-overlay">
      <div class="modal" role="dialog" aria-modal="true" style="max-width:420px;">
        <div class="modal-head">
          <h3>
            <AppIcon :name="stockModal.delta > 0 ? 'plus-circle' : 'minus-circle'" :size="18" />
            {{ stockModal.delta > 0 ? 'Ajouter du stock' : 'Retirer du stock' }}
          </h3>
          <button class="close-btn" @click="closeStockModal()" aria-label="Fermer">✕</button>
        </div>
        <div class="modal-body">
          <p style="margin:0 0 12px;font-size:13px;color:var(--c-text-muted);">
            Produit : <strong>{{ stockModal.produit?.nom }}</strong><br>
            Stock actuel : <strong>{{ stockModal.produit?.stock }}</strong>
          </p>
          <div class="form-group">
            <label for="stock-ajust-qte">Quantité à {{ stockModal.delta > 0 ? 'ajouter' : 'retirer' }} *</label>
            <input
              id="stock-ajust-qte"
              type="number"
              min="1"
              v-model.number="stockModal.qte"
              @keyup.enter="confirmerAjustementStock"
              autoFocus
            />
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeStockModal()">Annuler</button>
          <button class="btn btn-nouveau" @click="confirmerAjustementStock" :disabled="!stockModal.qte || stockModal.qte < 1">
            <AppIcon name="check" :size="15" /> Valider
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import api from '../../services/api';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';

const { toast } = useToast();
const { confirm } = useConfirm();

const produits = ref([]);
const alertes = ref({ ruptures: [], faibles: [], total: 0 });
const loading = ref(true);
const showForm = ref(false);
const editing = ref(null);
const search = ref('');
const form = ref({ nom: '', categorie: 'Déodorant', prixAchat: 0, prixVente: 0, prixGros: 0, stock: 0, seuilAlerte: 5, fournisseur: '', unite: '' });
const stockModal = ref({ show: false, produit: null, delta: 1, qte: 1 });

function openStockModal(p, delta) {
  stockModal.value = { show: true, produit: p, delta, qte: 1 };
}

function closeStockModal() {
  stockModal.value = { show: false, produit: null, delta: 1, qte: 1 };
}

async function confirmerAjustementStock() {
  const { produit, delta, qte } = stockModal.value;
  if (!produit || !qte || qte < 1) return;
  try {
    await api.post(`/produits/${produit.id}/stock`, {
      quantite: delta > 0 ? qte : -qte,
      type: delta > 0 ? 'ENTREE' : 'SORTIE',
      motif: 'Ajustement manuel',
    });
    toast({
      type: 'success',
      message: `Stock mis à jour pour ${produit.nom} (${delta > 0 ? '+' : '-'}${qte})`,
    });
    closeStockModal();
    loadProduits();
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: err.response?.data?.message || 'Erreur lors de la mise à jour' });
  }
}

const filteredProduits = computed(() => {
  if (!search.value) return produits.value;
  const q = search.value.toLowerCase();
  return produits.value.filter(p => (p.nom || '').toLowerCase().includes(q) || (p.categorie || '').toLowerCase().includes(q) || (p.ref || '').toLowerCase().includes(q));
});

const columnKeyMap = {
  nom: (p) => p.nom,
  categorie: (p) => p.categorie,
  prixVente: (p) => p.prixVente,
  marge: (p) => p.marge,
  stock: (p) => p.stock,
  seuilAlerte: (p) => p.seuilAlerte,
};
const { sortKey, sortDir, toggleSort, sorted: sortedProduits } = useTableSort(filteredProduits, columnKeyMap);

async function exporterProduits() {
  exporterLignesCSV('produits', sortedProduits.value, ['id', 'nom', 'ref', 'categorie', 'prixAchat', 'prixVente', 'marge', 'stock', 'seuilAlerte']);
}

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

function openForm() {
  editing.value = null;
  form.value = { nom: '', categorie: 'Déodorant', prixAchat: 0, prixVente: 0, prixGros: 0, stock: 0, seuilAlerte: 5, fournisseur: '', unite: '' };
  showForm.value = true;
}

function editProduit(p) {
  editing.value = p.id;
  form.value = {
    nom: p.nom || '',
    categorie: p.categorie || 'Déodorant',
    prixAchat: p.prixAchat || 0,
    prixVente: p.prixVente || 0,
    prixGros: p.prixGros || 0,
    stock: p.stock || 0,
    seuilAlerte: p.seuilAlerte || 5,
    fournisseur: p.fournisseur || '',
    unite: p.unite || '',
  };
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
  editing.value = null;
}

async function saveProduit() {
  try {
    const data = {
      nom: form.value.nom,
      categorie: form.value.categorie,
      prixAchat: form.value.prixAchat,
      prixAchatHT: form.value.prixAchat,
      prixVente: form.value.prixVente,
      prixVenteHT: form.value.prixVente,
      prixGros: form.value.prixGros,
      prixGrosHT: form.value.prixGros,
      marge: form.value.prixVente > 0 ? ((form.value.prixVente - form.value.prixAchat) / form.value.prixVente * 100).toFixed(1) : 0,
      stock: parseInt(form.value.stock) || 0,
      seuilAlerte: parseInt(form.value.seuilAlerte) || 5,
      fournisseur: form.value.fournisseur,
      unite: form.value.unite,
      tvaAchat: false,
      tvaVente: false,
      airsi: false,
    };
    if (editing.value) {
      await api.patch(`/produits/${editing.value}`, data);
    } else {
      await api.post('/produits', data);
    }
    closeForm();
    loadProduits();
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

async function deleteProduit(id) {
  const ok = await confirm({ message: 'Supprimer ce produit ?', danger: true });
  if (!ok) return;
  try { await api.delete(`/produits/${id}`); loadProduits(); } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

async function updateStock(p, delta) {
  openStockModal(p, delta);
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
</script>
