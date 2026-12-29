<template>
  <div>
    <div class="toolbar">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="calendar" :size="20" /> Lots & péremption</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Suivez les dates de péremption de vos lots, repérez les produits périmés ou proches de l'être et mettez à jour leurs informations.
        </p>
      </div>
      <div class="gap-8 per-actions">
        <button type="button" class="btn btn-ghost" :disabled="loading" @click="chargerListe">
          <AppIcon name="refresh" :size="15" /> Actualiser
        </button>
        <button type="button" class="btn btn-ghost" :disabled="loading || !produits.length" @click="imprimerEtat">
          <AppIcon name="printer" :size="15" /> Imprimer l'état
        </button>
        <button type="button" class="btn btn-ghost" :disabled="loading || !produits.length" @click="exporter">
          <AppIcon name="download" :size="15" /> Exporter
        </button>
      </div>
    </div>

    <div v-if="stats.perimes > 0" class="alert alert-rouge" style="margin-bottom:16px;align-items:flex-start;">
      <AppIcon name="alert-triangle" :size="16" style="margin-top:2px;" />
      <span>
        <strong>{{ stats.perimes }} produit(s) périmé(s) encore en stock</strong>
        ({{ formatMontant(stats.valeurPerimee) }} FCFA) : retirez-les de la vente et ajustez leur stock.
      </span>
    </div>

    <div class="stat-row" style="margin-bottom:16px;">
      <div class="stat-item">
        <div class="val" :style="{ color: stats.perimes > 0 ? 'var(--rouge)' : 'var(--vert)' }">{{ stats.perimes }}</div>
        <div class="lbl">Périmés · {{ formatMontant(stats.valeurPerimee) }} FCFA</div>
      </div>
      <div class="stat-item">
        <div class="val" :style="{ color: stats.proches > 0 ? 'var(--orange)' : 'var(--texte)' }">{{ stats.proches }}</div>
        <div class="lbl">Bientôt périmés (≤ {{ seuilJours }} j) · {{ formatMontant(stats.valeurProche) }} FCFA</div>
      </div>
      <div class="stat-item">
        <div class="val" style="color:var(--vert);">{{ stats.ok }}</div>
        <div class="lbl">Conformes (au-delà de l'horizon)</div>
      </div>
      <div class="stat-item">
        <div class="val" style="color:var(--texte-sec);">{{ stats.sansDate }}</div>
        <div class="lbl">Sans date de péremption</div>
      </div>
    </div>

    <div class="panel" style="margin-bottom:16px;">
      <div class="panel-body" style="padding:16px;">
        <div class="per-filtres">
          <div class="form-group">
            <label for="per-recherche">Recherche</label>
            <input id="per-recherche" type="search" v-model="filtres.search" placeholder="Nom, lot, référence, fournisseur…">
          </div>
          <div class="form-group">
            <label for="per-statut">Statut</label>
            <select id="per-statut" v-model="filtres.statut">
              <option value="">Tous les statuts</option>
              <option value="PERIME">Périmé</option>
              <option value="PROCHE">Bientôt périmé</option>
              <option value="OK">Conforme</option>
              <option value="SANS_DATE">Sans date</option>
            </select>
          </div>
          <div class="form-group">
            <label for="per-horizon">Horizon « bientôt périmé »</label>
            <select id="per-horizon" v-model.number="filtres.jours">
              <option v-for="j in horizons" :key="j" :value="j">≤ {{ j }} jours</option>
            </select>
          </div>
          <div class="form-group">
            <label>&nbsp;</label>
            <button type="button" class="btn btn-ghost" style="width:100%;" :disabled="!filtresActifs" @click="reinitialiserFiltres">
              <AppIcon name="x" :size="14" /> Réinitialiser
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="chargerListe">Réessayer</button>
    </div>

    <div class="panel">
      <div class="panel-head">
        <h3><AppIcon name="package" :size="16" /> Produits et lots</h3>
        <span v-if="total" style="font-size:12px;color:var(--texte-sec);">{{ total }} produit(s)</span>
      </div>
      <div class="panel-body" style="padding:0;">
        <table v-mobile-cards="['Statut', 'Stock']">
          <thead>
            <tr>
              <th>Produit</th>
              <th>N° de lot</th>
              <th>Péremption</th>
              <th class="text-right">Stock</th>
              <th class="text-right">Valeur stock</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="7" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des péremptions…</td>
            </tr>
            <template v-else>
              <tr v-for="p in produits" :key="p.id">
                <td>
                  <strong>{{ p.nom }}</strong>
                  <div v-if="p.categorie || p.ref" style="font-size:11px;color:var(--texte-sec);">
                    {{ [p.categorie, p.ref].filter(Boolean).join(' · ') }}
                  </div>
                </td>
                <td>{{ p.numeroLot || '—' }}</td>
                <td style="white-space:nowrap;">
                  <template v-if="p.datePeremption">
                    <strong>{{ formaterDatePeremption(p.datePeremption) }}</strong>
                    <div style="font-size:11px;color:var(--texte-sec);">{{ libelleEcheance(p.joursAvantPeremption) }}</div>
                  </template>
                  <span v-else style="color:var(--texte-sec);">Non renseignée</span>
                </td>
                <td class="text-right" style="white-space:nowrap;">
                  <strong>{{ p.stock }}</strong>
                  <small v-if="p.unite" style="color:var(--texte-sec);"> {{ p.unite }}</small>
                </td>
                <td class="text-right" style="white-space:nowrap;">{{ formatMontant(p.valeurStock) }} FCFA</td>
                <td>
                  <span class="badge" :class="classeStatutPeremption(p.statutPeremption)">
                    {{ libelleStatutPeremption(p.statutPeremption) }}
                  </span>
                </td>
                <td>
                  <button
                    v-if="peutModifierLot"
                    type="button"
                    class="btn btn-edit btn-sm"
                    :title="`Modifier le lot et la date de péremption de ${p.nom}`"
                    @click="ouvrirEdition(p)"
                  >
                    <AppIcon name="pencil" :size="15" /> Lot / date
                  </button>
                  <span v-else style="font-size:12px;color:var(--texte-sec);">Lecture seule</span>
                </td>
              </tr>
              <tr v-if="!produits.length">
                <td colspan="7">
                  <BaseEmptyState
                    compact
                    icon="calendar"
                    title="Aucun produit à afficher"
                    :text="filtresActifs ? 'Aucun produit ne correspond à ces filtres.' : 'Ajoutez des produits pour suivre leurs lots et dates de péremption.'"
                  >
                    <button v-if="filtresActifs" type="button" class="btn btn-ghost btn-sm" @click="reinitialiserFiltres">
                      <AppIcon name="x" :size="14" /> Effacer les filtres
                    </button>
                  </BaseEmptyState>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
        <div v-if="!loading" class="panel-foot">
          <BasePagination v-if="total > 0" :page="page" :total="total" :totalPages="totalPages" :perPage="perPage" @update:page="page = $event" />
        </div>
      </div>
    </div>

    <!-- Modal lot / date -->
    <BaseModal v-model="showEdit" title="Lot et date de péremption" width="480px">
      <div v-if="editionErreur" class="alert alert-rouge" style="margin-bottom:14px;">
        <AppIcon name="alert-triangle" :size="16" /> {{ editionErreur }}
      </div>
      <p style="margin:0 0 14px;font-size:13px;color:var(--texte-sec);">
        Produit : <strong>{{ produitEdite?.nom }}</strong>
      </p>
      <div class="form-group">
        <label for="per-edit-lot">Numéro de lot</label>
        <input id="per-edit-lot" type="text" v-model="formEdition.numeroLot" maxlength="80" placeholder="Ex: LOT-2026-12">
      </div>
      <div class="form-group" style="margin-top:12px;">
        <label for="per-edit-date">Date de péremption</label>
        <input id="per-edit-date" type="date" v-model="formEdition.datePeremption">
      </div>
      <div class="alert alert-bleu" style="margin-top:14px;">
        <AppIcon name="info" :size="16" />
        <span>Laissez les champs vides pour retirer le lot et la date. Le stock n'est pas modifié par cette action.</span>
      </div>
      <template #footer>
        <button type="button" class="btn btn-ghost" :disabled="editionEnCours" @click="showEdit = false">Annuler</button>
        <button type="button" class="btn btn-nouveau" :disabled="editionEnCours" @click="enregistrerEdition">
          <AppIcon :name="editionEnCours ? 'clock' : 'save'" :size="15" />
          {{ editionEnCours ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import BasePagination from '../../components/common/BasePagination.vue';
import BaseModal from '../../components/common/BaseModal.vue';
import { useToast } from '../../composables/useToast';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';
import { formatMontant, imprimerDocument } from '../../utils/documents';
import { exporterLignesCSV } from '../../utils/exports';
import {
  SEUIL_PEREMPTION_JOURS,
  HORIZONS_PEREMPTION,
  statutPeremption,
  libelleStatutPeremption,
  classeStatutPeremption,
  libelleEcheance,
  formaterDatePeremption,
  datePourInput,
  titreEtatPeremption,
  construireEtatPeremption,
} from '../../utils/peremption';

const auth = useAuthStore();
const { toast } = useToast();
const role = computed(() => auth.user?.role);
const peutModifierLot = computed(() => can(role.value, 'produits.edit'));

const horizons = HORIZONS_PEREMPTION;
const perPage = 20;
const produits = ref([]);
const page = ref(1);
const total = ref(0);
const loading = ref(true);
const erreur = ref('');
const filtres = ref({ search: '', statut: '', jours: SEUIL_PEREMPTION_JOURS });
const stats = ref({
  total: 0,
  perimes: 0,
  proches: 0,
  ok: 0,
  sansDate: 0,
  valeurPerimee: 0,
  valeurProche: 0,
  valeurTotale: 0,
  seuilJours: SEUIL_PEREMPTION_JOURS,
});
const entreprise = ref({});

const showEdit = ref(false);
const editionEnCours = ref(false);
const editionErreur = ref('');
const produitEdite = ref(null);
const formEdition = ref({ numeroLot: '', datePeremption: '' });

const seuilJours = computed(() => stats.value.seuilJours || filtres.value.jours || SEUIL_PEREMPTION_JOURS);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / perPage)));
const filtresActifs = computed(
  () =>
    String(filtres.value.search || '').trim() !== '' ||
    filtres.value.statut !== '' ||
    Number(filtres.value.jours) !== SEUIL_PEREMPTION_JOURS,
);

let rechercheTimer = null;
let requeteId = 0;

function messageErreur(err, defaut) {
  const message = err?.response?.data?.message;
  if (Array.isArray(message)) return message.join(' ');
  return message || defaut;
}

async function chargerEntreprise() {
  try {
    const { data } = await api.get('/parametres');
    entreprise.value = data || {};
  } catch {
    /* paramètres optionnels pour l'en-tête des documents */
  }
}

async function chargerListe() {
  const id = ++requeteId;
  loading.value = true;
  erreur.value = '';
  try {
    const params = {
      page: page.value,
      limit: perPage,
      jours: Number(filtres.value.jours) || SEUIL_PEREMPTION_JOURS,
    };
    if (filtres.value.statut) params.statut = filtres.value.statut;
    const terme = String(filtres.value.search || '').trim();
    if (terme) params.search = terme;
    const { data } = await api.get('/produits/peremption', { params });
    if (id !== requeteId) return;
    produits.value = Array.isArray(data.data) ? data.data : [];
    total.value = data.meta?.total || 0;
    if (data.stats) stats.value = { ...stats.value, ...data.stats };
  } catch (err) {
    if (id !== requeteId) return;
    produits.value = [];
    total.value = 0;
    erreur.value = messageErreur(err, 'Impossible de charger les péremptions.');
  } finally {
    if (id === requeteId) loading.value = false;
  }
}

function rechargerDepuisPage1() {
  if (page.value !== 1) page.value = 1;
  else chargerListe();
}

function reinitialiserFiltres() {
  filtres.value = { search: '', statut: '', jours: SEUIL_PEREMPTION_JOURS };
}

watch(
  () => [filtres.value.statut, filtres.value.jours],
  () => rechargerDepuisPage1(),
);

watch(
  () => filtres.value.search,
  () => {
    clearTimeout(rechercheTimer);
    rechercheTimer = setTimeout(() => rechargerDepuisPage1(), 300);
  },
);

watch(page, () => chargerListe());

onMounted(() => {
  chargerEntreprise();
  chargerListe();
});

onBeforeUnmount(() => {
  clearTimeout(rechercheTimer);
  requeteId += 1;
});

// ---------- Édition lot / date ----------
function ouvrirEdition(produit) {
  produitEdite.value = produit;
  editionErreur.value = '';
  formEdition.value = {
    numeroLot: produit.numeroLot || '',
    datePeremption: datePourInput(produit.datePeremption),
  };
  showEdit.value = true;
}

async function enregistrerEdition() {
  if (editionEnCours.value || !produitEdite.value) return;
  editionErreur.value = '';
  editionEnCours.value = true;
  try {
    const { data } = await api.patch(`/produits/${produitEdite.value.id}`, {
      numeroLot: String(formEdition.value.numeroLot || '').trim(),
      datePeremption: formEdition.value.datePeremption || '',
    });
    showEdit.value = false;
    toast({
      type: 'success',
      message:
        data.numeroLot || data.datePeremption
          ? `Lot et date de péremption mis à jour pour ${produitEdite.value.nom}.`
          : `Lot et date de péremption retirés pour ${produitEdite.value.nom}.`,
    });
    chargerListe();
  } catch (err) {
    editionErreur.value = messageErreur(err, 'Impossible de mettre à jour le lot et la date.');
  } finally {
    editionEnCours.value = false;
  }
}

// ---------- Export / impression ----------
function exporter() {
  const lignes = produits.value.map((p) => ({
    nom: p.nom,
    categorie: p.categorie || '',
    ref: p.ref || '',
    numeroLot: p.numeroLot || '',
    datePeremption: p.datePeremption ? formaterDatePeremption(p.datePeremption) : '',
    echeance: libelleEcheance(p.joursAvantPeremption),
    joursAvantPeremption: p.joursAvantPeremption ?? '',
    stock: p.stock,
    unite: p.unite || '',
    prixAchat: p.prixAchat,
    valeurStock: p.valeurStock,
    statut: libelleStatutPeremption(p.statutPeremption),
  }));
  exporterLignesCSV('peremption', lignes, [
    'nom', 'categorie', 'ref', 'numeroLot', 'datePeremption', 'echeance', 'joursAvantPeremption',
    'stock', 'unite', 'prixAchat', 'valeurStock', 'statut',
  ]);
}

function imprimerEtat() {
  try {
    const lignes = produits.value.map((p) => ({
      ...p,
      statutPeremption: p.statutPeremption || statutPeremption(p.datePeremption, seuilJours.value),
    }));
    const html = construireEtatPeremption({
      produits: lignes,
      stats: stats.value,
      filtres: filtres.value,
      entreprise: entreprise.value,
      seuilJours: seuilJours.value,
    });
    imprimerDocument(html, titreEtatPeremption(seuilJours.value));
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: "Impossible de préparer l'état des péremptions." });
  }
}
</script>

<style scoped>
.per-filtres {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
  align-items: end;
}

.per-filtres .form-group {
  margin-bottom: 0;
}

.per-actions {
  flex-wrap: wrap;
  justify-content: flex-end;
}
</style>
