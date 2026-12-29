<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher (nom, référence, code-barres…)" v-model="search" aria-label="Rechercher un produit">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterProduits" :disabled="loading || !produits.length"><AppIcon name="download" :size="15" /> Exporter</button>
        <button v-if="peutCreer" class="btn btn-nouveau" @click="openForm()"><AppIcon name="plus" :size="15" /> Nouveau produit</button>
      </div>
    </div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="loadProduits">Réessayer</button>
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
      <TableSkeleton v-if="loading" :rows="6" :cols="6" label="Chargement des produits…" />
      <table v-else id="tbl-stock" v-mobile-cards="['Prix vente', 'Stock']">
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'nom' }" @click="toggleSort('nom')">Produit <AppIcon v-if="sortKey === 'nom'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Photo</th>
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
          <tr v-for="p in produits" :key="p.id">
            <td>
              <strong>{{ p.nom }}</strong><br><small style="color:var(--texte-sec);">{{ p.ref }}</small>
              <div v-if="p.numeroLot || p.datePeremption" style="font-size:11px;color:var(--texte-sec);margin-top:2px;">
                <span v-if="p.numeroLot">Lot {{ p.numeroLot }}</span>
                <span v-if="p.numeroLot && p.datePeremption"> · </span>
                <span v-if="p.datePeremption">{{ formaterDatePeremption(p.datePeremption) }}</span>
                <span
                  v-if="badgePeremption(p)"
                  class="badge"
                  :class="classeStatutPeremption(badgePeremption(p))"
                  style="margin-left:4px;"
                >{{ libelleCourtStatutPeremption(badgePeremption(p)) }}</span>
              </div>
            </td>
            <td>
              <span class="prod-thumb" :class="{ 'is-empty': !imageProduit(p) || brokenImages[p.id] }">
                <img
                  v-if="imageProduit(p) && !brokenImages[p.id]"
                  :src="imageProduit(p)"
                  :alt="`Photo de ${p.nom}`"
                  loading="lazy"
                  @error="brokenImages[p.id] = true"
                />
                <AppIcon v-else name="package" :size="18" />
              </span>
            </td>
            <td><span class="badge badge-bleu">{{ p.categorie }}</span></td>
            <td>{{ formatMoney(p.prixAchat) }} FCFA</td>
            <td><strong>{{ formatMoney(p.prixVente) }} FCFA</strong></td>
            <td><span style="font-weight:700;color:var(--c-text);">{{ p.marge }}%</span></td>
            <td>
              <span style="font-weight:700;" :style="{ color: p.stock <= p.seuilAlerte ? 'var(--rouge)' : 'var(--c-text)' }">{{ p.stock }}</span>
              <div v-if="peutStock" style="display:flex;gap:4px;margin-top:4px;">
                <button class="btn btn-ghost btn-sm" @click="updateStock(p, -1)" title="Retirer"><AppIcon name="minus" :size="14" /></button>
                <button class="btn btn-success btn-sm" @click="updateStock(p, 1)" title="Ajouter"><AppIcon name="plus" :size="14" /></button>
              </div>
            </td>
            <td>{{ p.seuilAlerte }}</td>
            <td class="gap-8">
              <button
                v-if="peutVoirMouvements"
                class="btn btn-ghost btn-sm"
                title="Voir l'historique des mouvements de stock de ce produit"
                @click="ouvrirHistorique(p)"
              >
                <AppIcon name="activity" :size="15" /> Historique
              </button>
              <button v-if="peutModifier" class="btn btn-edit btn-sm" @click="editProduit(p)"><AppIcon name="pencil" :size="15" /> Modifier</button>
              <button v-if="peutSupprimer" class="btn btn-delete btn-sm" @click="deleteProduit(p.id)"><AppIcon name="trash" :size="15" /> Supprimer</button>
              <span v-if="!peutModifier && !peutSupprimer && !peutVoirMouvements" style="font-size:12px;color:var(--texte-sec);">Lecture seule</span>
            </td>
          </tr>
          <tr v-if="!produits.length">
            <td colspan="9">
              <BaseEmptyState
                compact
                :icon="rechercheActive ? 'search' : 'package'"
                :title="rechercheActive ? 'Aucun produit trouvé' : 'Aucun produit enregistré'"
                :text="rechercheActive ? 'Aucun résultat pour « ' + termeRecherche + ' ». Essayez un autre mot-clé.' : 'Ajoutez votre premier produit pour suivre vos prix et votre stock.'"
              >
                <button v-if="rechercheActive" type="button" class="btn btn-ghost btn-sm" @click="search = ''">
                  <AppIcon name="x" :size="14" /> Effacer la recherche
                </button>
                <button v-else-if="peutCreer" type="button" class="btn btn-nouveau btn-sm" @click="openForm()">
                  <AppIcon name="plus" :size="14" /> Nouveau produit
                </button>
              </BaseEmptyState>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!loading" class="panel-foot">
        <BasePagination v-if="total > 0" :page="page" :total="total" :totalPages="totalPages" :perPage="perPage" @update:page="page = $event" />
      </div>
    </div>

    <!-- Modal produit -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal">
        <div class="modal-head"><h3><AppIcon :name="editing ? 'pencil' : 'package'" :size="16" /> {{ editing ? 'Modifier le produit' : 'Nouveau produit' }}</h3><button class="close-btn" aria-label="Fermer" @click="closeForm()"><AppIcon name="x" :size="18" /></button></div>
        <div class="modal-body">
          <div v-if="formError" class="alert alert-rouge" style="margin-bottom:14px;"><AppIcon name="alert-triangle" :size="16" /> {{ formError }}</div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">1</span> Informations sur le produit</div>
            <div class="form-grid form-grid-2">
              <div class="form-group" :class="{ 'has-error': fieldErrors.nom }" style="grid-column:1/-1;">
                <label>Nom du produit *</label>
                <input type="text" v-model="form.nom" placeholder="Ex: Déodorant Roll-on Fresh 50ml" :aria-invalid="fieldErrors.nom ? 'true' : 'false'" @input="fieldErrors.nom = ''">
                <span v-if="fieldErrors.nom" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.nom }}</span>
              </div>
              <div class="form-group"><label>Catégorie</label>
                <select v-model="form.categorie"><option>Déodorant</option><option>Shampooing</option><option>Lait corps</option><option>Parfum / Eau de cologne</option><option>Gel lubrifiant</option><option>Préservatif</option><option>Soin capillaire</option><option>Hygiène intime</option><option>Bain de Bouche</option><option>Savon</option><option>Gel Douche</option><option>Gamme Baby</option><option>Huile de corps</option><option>Produit BIO</option><option>Test de Grossesse</option><option>Autre</option></select></div>
              <div class="form-group">
                <label>Unité</label>
                <input type="text" v-model="form.unite" placeholder="pièce, flacon...">
              </div>
              <div class="form-group" style="grid-column:1/-1;">
                <label>Photo du produit <span class="photo-optionnel">(facultatif)</span></label>
                <div class="photo-field">
                  <div class="photo-preview" :class="{ 'has-photo': !!photoApercu }">
                    <img v-if="photoApercu" :src="photoApercu" alt="Aperçu de la photo du produit" />
                    <AppIcon v-else name="upload" :size="24" />
                  </div>
                  <div class="photo-actions">
                    <input
                      ref="photoInput"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      class="sr-only"
                      @change="choisirPhoto"
                    />
                    <div class="row" style="gap:6px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-ghost btn-sm" :disabled="compressingPhoto" @click="declencherChoixPhoto">
                        <AppIcon :name="compressingPhoto ? 'clock' : 'upload'" :size="14" />
                        {{ compressingPhoto ? 'Compression…' : photoApercu ? 'Changer la photo' : 'Choisir une photo' }}
                      </button>
                      <button v-if="photoApercu" type="button" class="btn btn-delete btn-sm" :disabled="compressingPhoto" @click="retirerPhoto">
                        <AppIcon name="trash" :size="14" /> Retirer
                      </button>
                    </div>
                    <small class="photo-hint">JPEG, PNG ou WebP (8 Mo max.) : la photo est redimensionnée et compressée automatiquement pour la boutique en ligne.</small>
                    <span v-if="photoError" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ photoError }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">2</span> Prix & marge</div>
            <p class="form-section-desc">Le prix d'achat et le prix de vente servent au calcul de la marge.</p>
            <div class="form-grid form-grid-2">
              <div class="form-group" :class="{ 'has-error': fieldErrors.prixAchat }">
                <label>Prix d'achat (FCFA) *</label>
                <input type="number" v-model="form.prixAchat" placeholder="1000" min="0" :aria-invalid="fieldErrors.prixAchat ? 'true' : 'false'" @input="fieldErrors.prixAchat = ''">
                <span v-if="fieldErrors.prixAchat" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.prixAchat }}</span>
              </div>
              <div class="form-group" :class="{ 'has-error': fieldErrors.prixVente }">
                <label>Prix de vente (FCFA) *</label>
                <input type="number" v-model="form.prixVente" placeholder="1300" min="0" :aria-invalid="fieldErrors.prixVente ? 'true' : 'false'" @input="fieldErrors.prixVente = ''">
                <span v-if="fieldErrors.prixVente" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.prixVente }}</span>
              </div>
              <div class="form-group"><label>Prix grossiste (FCFA)</label><input type="number" v-model="form.prixGros" placeholder="1200" min="0"></div>
            </div>
          </div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">3</span> Stock, lot & fournisseur</div>
            <div class="form-grid form-grid-2">
              <div class="form-group"><label>Stock actuel</label><input type="number" v-model="form.stock" min="0"></div>
              <div class="form-group"><label>Seuil d'alerte</label><input type="number" v-model="form.seuilAlerte" min="0"></div>
              <div class="form-group"><label>Numéro de lot</label><input type="text" v-model="form.numeroLot" maxlength="80" placeholder="Ex: LOT-2026-12"></div>
              <div class="form-group"><label>Date de péremption</label><input type="date" v-model="form.datePeremption"></div>
              <div class="form-group" style="grid-column:1/-1;"><label>Fournisseur</label><input type="text" v-model="form.fournisseur" placeholder="Grossiste CI"></div>
            </div>
            <p class="form-section-desc" style="margin:8px 0 0;">Le lot et la date de péremption sont facultatifs ; ils alimentent les alertes et l'écran Péremption.</p>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="closeForm()" :disabled="saving">Annuler</button>
          <button class="btn btn-nouveau" @click="saveProduit()" :disabled="saving">
            <AppIcon :name="saving ? 'clock' : 'save'" :size="15" />
            {{ saving ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Modale d'ajustement de stock (remplace le prompt natif) -->
    <div v-if="stockModal.show" class="modal-overlay show">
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
            <template v-if="stockModal.delta < 0">
              <br>
              <span style="color:var(--c-orange);">Vous pouvez retirer au maximum {{ stockModal.produit?.stock }} unité(s).</span>
            </template>
          </p>
          <div class="form-group">
            <label for="stock-ajust-qte">Quantité à {{ stockModal.delta > 0 ? 'ajouter' : 'retirer' }} *</label>
            <input
              id="stock-ajust-qte"
              type="number"
              min="1"
              :max="stockModal.delta < 0 ? stockModal.produit?.stock : undefined"
              v-model.number="stockModal.qte"
              @keyup.enter="confirmerAjustementStock"
              autofocus
            />
            <span
              v-if="stockModal.qte >= 1"
              style="font-size:12px;"
              :style="{ color: stockApresAjustement < 0 ? 'var(--c-danger)' : 'var(--c-text-muted)' }"
            >
              <template v-if="stockApresAjustement < 0">Stock insuffisant pour ce retrait.</template>
              <template v-else>Nouveau stock : <strong>{{ stockApresAjustement }}</strong></template>
            </span>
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
import { ref, computed, onMounted, watch, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import api from '../../services/api';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import BasePagination from '../../components/common/BasePagination.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';
import { compresserImage, resolveImageUrl } from '../../utils/images';
import {
  statutPeremption,
  libelleCourtStatutPeremption,
  classeStatutPeremption,
  formaterDatePeremption,
  datePourInput,
} from '../../utils/peremption';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const routeur = useRouter();
const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutCreer = computed(() => can(role.value, 'produits.create'));
const peutModifier = computed(() => can(role.value, 'produits.edit'));
const peutSupprimer = computed(() => can(role.value, 'produits.delete'));
const peutStock = computed(() => can(role.value, 'produits.stock'));
const peutAlertes = computed(() => can(role.value, 'produits.alertes'));
const peutVoirMouvements = computed(() => can(role.value, 'screen.mouvements-stock'));

function ouvrirHistorique(produit) {
  if (!produit?.id) return;
  routeur.push({ path: '/admin/achats/mouvements-stock', query: { produitId: produit.id } });
}

const { toast } = useToast();
const { confirm } = useConfirm();

const produits = ref([]);
const brokenImages = ref({});
const alertes = ref({ ruptures: [], faibles: [], total: 0 });
const loading = ref(true);
const erreur = ref('');
const showForm = ref(false);
const editing = ref(null);
const search = ref('');
const page = ref(1);
const perPage = 10;
const total = ref(0);
const sortKey = ref('nom');
const sortDir = ref('asc');
const form = ref({ nom: '', categorie: 'Déodorant', prixAchat: 0, prixVente: 0, prixGros: 0, stock: 0, seuilAlerte: 5, fournisseur: '', unite: '', numeroLot: '', datePeremption: '', imageUrl: '' });
const photoInput = ref(null);
const photoExistante = ref('');
const photoModifiee = ref(false);
const compressingPhoto = ref(false);
const photoError = ref('');
const photoApercu = computed(() => form.value.imageUrl || photoExistante.value);

function imageProduit(p) {
  return resolveImageUrl(p?.imageUrl);
}

function declencherChoixPhoto() {
  photoError.value = '';
  photoInput.value?.click();
}

async function choisirPhoto(event) {
  const fichier = event.target?.files?.[0];
  if (event.target) event.target.value = '';
  if (!fichier) return;
  photoError.value = '';
  compressingPhoto.value = true;
  try {
    form.value.imageUrl = await compresserImage(fichier);
    photoModifiee.value = true;
  } catch (err) {
    photoError.value = err?.message || 'Impossible de lire cette photo.';
  } finally {
    compressingPhoto.value = false;
  }
}

function retirerPhoto() {
  form.value.imageUrl = '';
  photoExistante.value = '';
  photoModifiee.value = true;
  photoError.value = '';
}
const stockModal = ref({ show: false, produit: null, delta: 1, qte: 1 });
const stockApresAjustement = computed(() => {
  const { produit, delta, qte } = stockModal.value;
  return Number(produit?.stock || 0) + delta * (Number(qte) || 0);
});
const saving = ref(false);
const formError = ref('');
const fieldErrors = ref({});

function openStockModal(p, delta) {
  stockModal.value = { show: true, produit: p, delta, qte: 1 };
}

function closeStockModal() {
  stockModal.value = { show: false, produit: null, delta: 1, qte: 1 };
}

async function confirmerAjustementStock() {
  const { produit, delta, qte } = stockModal.value;
  if (!produit || !qte || qte < 1) return;
  if (delta < 0 && qte > Number(produit.stock)) {
    toast({
      type: 'danger',
      message: `Impossible de retirer ${qte} unité(s) : il ne reste que ${produit.stock} en stock pour ${produit.nom}.`,
    });
    return;
  }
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

const termeRecherche = computed(() => search.value.trim());
const rechercheActive = computed(() => termeRecherche.value.length > 0);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / perPage)));

let searchTimer = null;
let requeteId = 0;

function rechargerDepuisPage1() {
  if (page.value !== 1) page.value = 1;
  else loadProduits();
}

function toggleSort(col) {
  if (sortKey.value === col) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = col;
    sortDir.value = 'asc';
  }
  rechargerDepuisPage1();
}

async function exporterProduits() {
  const lignes = produits.value.map((p) => ({
    ...p,
    datePeremption: datePourInput(p.datePeremption),
  }));
  exporterLignesCSV('produits', lignes, [
    'id', 'nom', 'ref', 'categorie', 'prixAchat', 'prixVente', 'marge', 'stock', 'seuilAlerte',
    'numeroLot', 'datePeremption',
  ]);
}

function badgePeremption(produit) {
  if (!produit?.datePeremption || Number(produit.stock || 0) <= 0) return '';
  const statut = statutPeremption(produit.datePeremption);
  return statut === 'PERIME' || statut === 'PROCHE' ? statut : '';
}

onMounted(() => {
  loadProduits();
  if (peutAlertes.value) chargerAlertes();
});

watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => rechargerDepuisPage1(), 300);
});

watch(page, () => loadProduits());

onBeforeUnmount(() => {
  clearTimeout(searchTimer);
  requeteId += 1;
});

async function chargerAlertes() {
  if (!peutAlertes.value) return;
  try {
    const { data } = await api.get('/produits/alertes');
    alertes.value = {
      ruptures: Array.isArray(data?.ruptures) ? data.ruptures : [],
      faibles: Array.isArray(data?.faibles) ? data.faibles : [],
      total: data?.total || 0,
    };
  } catch {
    // Les alertes sont secondaires : on n'empêche pas l'affichage de la liste.
  }
}

async function loadProduits() {
  const id = ++requeteId;
  loading.value = true;
  erreur.value = '';
  try {
    const params = { page: page.value, limit: perPage, sort: sortKey.value, order: sortDir.value };
    const q = termeRecherche.value;
    if (q) params.search = q;
    const { data } = await api.get('/produits', { params });
    if (id !== requeteId) return;
    produits.value = data.data || [];
    total.value = data.meta?.total || 0;
  } catch (err) {
    if (id !== requeteId) return;
    produits.value = [];
    total.value = 0;
    erreur.value = err.response?.data?.message || 'Impossible de charger les produits. Vérifiez votre connexion et réessayez.';
  } finally {
    if (id === requeteId) loading.value = false;
  }
}

function openForm() {
  editing.value = null;
  formError.value = '';
  fieldErrors.value = {};
  form.value = { nom: '', categorie: 'Déodorant', prixAchat: 0, prixVente: 0, prixGros: 0, stock: 0, seuilAlerte: 5, fournisseur: '', unite: '', numeroLot: '', datePeremption: '', imageUrl: '' };
  photoExistante.value = '';
  photoModifiee.value = false;
  photoError.value = '';
  showForm.value = true;
}

function editProduit(p) {
  editing.value = p.id;
  formError.value = '';
  fieldErrors.value = {};
  photoError.value = '';
  photoModifiee.value = false;
  const image = String(p.imageUrl || '').trim();
  if (/^https:\/\//i.test(image)) {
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
      numeroLot: p.numeroLot || '',
      datePeremption: datePourInput(p.datePeremption),
      imageUrl: image,
    };
    photoExistante.value = image;
  } else {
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
      numeroLot: p.numeroLot || '',
      datePeremption: datePourInput(p.datePeremption),
      imageUrl: '',
    };
    photoExistante.value = image ? resolveImageUrl(image) : '';
  }
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
  editing.value = null;
  formError.value = '';
  fieldErrors.value = {};
}

function validerProduit() {
  const errors = {};
  if (!String(form.value.nom || '').trim()) errors.nom = 'Indiquez le nom du produit.';
  if (form.value.prixAchat === '' || form.value.prixAchat === null || Number(form.value.prixAchat) < 0) {
    errors.prixAchat = 'Saisissez un prix d’achat valide (0 ou plus).';
  }
  if (form.value.prixVente === '' || form.value.prixVente === null || Number(form.value.prixVente) < 0) {
    errors.prixVente = 'Saisissez un prix de vente valide (0 ou plus).';
  }
  fieldErrors.value = errors;
  return Object.keys(errors).length === 0;
}

async function saveProduit() {
  if (saving.value) return;
  formError.value = '';
  if (!validerProduit()) {
    formError.value = 'Veuillez corriger les champs signalés ci-dessous.';
    return;
  }
  saving.value = true;
  try {
    const data = {
      nom: form.value.nom,
      categorie: form.value.categorie,
      prixAchat: form.value.prixAchat,
      prixAchatHT: form.value.prixAchat,
      prixVente: form.value.prixVente,
      prixVenteHT: form.value.prixVente,
      prixGros: form.value.prixGros,
      marge: form.value.prixVente > 0 ? ((form.value.prixVente - form.value.prixAchat) / form.value.prixVente * 100).toFixed(1) : 0,
      prixAchatFacture: form.value.prixAchat,
      stock: parseInt(form.value.stock) || 0,
      seuilAlerte: parseInt(form.value.seuilAlerte) || 5,
      fournisseur: form.value.fournisseur,
      unite: form.value.unite,
      numeroLot: form.value.numeroLot,
      datePeremption: form.value.datePeremption,
      tvaAchat: false,
      tvaVente: false,
      airsi: false,
    };
    if (editing.value) {
      if (photoModifiee.value) data.imageUrl = form.value.imageUrl || '';
      await api.patch(`/produits/${editing.value}`, data);
    } else {
      if (form.value.imageUrl) data.imageUrl = form.value.imageUrl;
      await api.post('/produits', data);
    }
    closeForm();
    loadProduits();
  } catch (err) {
    console.error(err);
    formError.value = err.response?.data?.message || 'Erreur lors de l’enregistrement du produit.';
  } finally {
    saving.value = false;
  }
}

async function deleteProduit(id) {
  const ok = await confirm({ message: 'Supprimer ce produit ?', danger: true });
  if (!ok) return;
  try {
    await api.delete(`/produits/${id}`);
    if (produits.value.length === 1 && page.value > 1) page.value -= 1;
    else loadProduits();
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

async function updateStock(p, delta) {
  openStockModal(p, delta);
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
</script>

<style scoped>
.prod-thumb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 10px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.14));
  color: var(--c-text-muted, #94a3b8);
}

.prod-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photo-optionnel {
  font-weight: 500;
  font-size: 11.5px;
  color: var(--c-text-muted, #94a3b8);
}

.photo-field {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.photo-preview {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 86px;
  height: 86px;
  border-radius: 14px;
  overflow: hidden;
  border: 1px dashed var(--glass-border-strong, rgba(255, 255, 255, 0.24));
  background: rgba(255, 255, 255, 0.05);
  color: var(--c-text-muted, #94a3b8);
}

.photo-preview.has-photo {
  border-style: solid;
}

.photo-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photo-actions {
  flex: 1 1 220px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
}

.photo-hint {
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--c-text-muted, #94a3b8);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
