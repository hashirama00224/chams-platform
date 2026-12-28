<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="package" :size="20" /> Commandes fournisseur automatiques</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Produits sous le seuil d'alerte, regroupés par fournisseur. La génération crée des commandes à réceptionner.
        </p>
      </div>
      <div class="gap-8">
        <button class="btn btn-ghost" @click="charger" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
        <button v-if="peutGenerer" class="btn btn-nouveau" @click="generer" :disabled="!nbSelectionnes || saving">
          <AppIcon :name="saving ? 'clock' : 'truck'" :size="15" />
          {{ saving ? 'Génération…' : `Générer ${nbSelectionnes} commande(s)` }}
        </button>
      </div>
    </div>

    <div class="stat-row" style="margin-bottom:16px;">
      <div class="stat-item"><div class="val">{{ resume.nbProduits || 0 }}</div><div class="lbl">Produits en alerte</div></div>
      <div class="stat-item"><div class="val">{{ resume.nbFournisseurs || 0 }}</div><div class="lbl">Fournisseurs concernés</div></div>
      <div class="stat-item"><div class="val">{{ formatMontant(resume.coutTotal || 0) }}</div><div class="lbl">Coût estimé (FCFA)</div></div>
      <div class="stat-item"><div class="val">{{ formatMontant(coutSelectionne) }}</div><div class="lbl">Coût sélectionné (FCFA)</div></div>
    </div>

    <div v-if="message" class="alert alert-vert" style="margin-bottom:16px;"><AppIcon name="check-circle" :size="16" /> {{ message }}</div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>

    <div v-if="loading" class="panel"><div class="panel-body text-center" style="padding:30px;color:var(--texte-sec);"><AppIcon name="clock" :size="16" /> Analyse du stock...</div></div>

    <div v-else-if="!groupes.length" class="panel">
      <div class="panel-body text-center" style="padding:30px;color:var(--vert);">
        <AppIcon name="check-circle" :size="16" /> Aucun produit sous le seuil d'alerte — le stock est suffisant.
      </div>
    </div>

    <div v-for="groupe in groupes" :key="groupe.cle" class="panel">
      <div class="panel-head">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <input type="checkbox" :checked="groupe.selectionne" :disabled="!peutGenerer" :aria-label="'Sélectionner le fournisseur ' + groupe.nom" @change="basculerGroupe(groupe)">
          <h3 style="margin:0;"><AppIcon name="factory" :size="16" /> {{ groupe.nom }}</h3>
          <span class="badge" :class="groupe.fournisseurId ? 'badge-vert' : 'badge-gris'">
            {{ groupe.fournisseurId ? 'Fournisseur enregistré' : 'Nom libre' }}
          </span>
          <small v-if="groupe.tel" style="color:var(--texte-sec);"><AppIcon name="phone" :size="16" /> {{ groupe.tel }}</small>
        </div>
        <div style="font-size:13px;">
          <strong>{{ groupe.nbProduits }}</strong> produit(s) ·
          <strong>{{ formatMontant(coutGroupe(groupe)) }}</strong> FCFA
        </div>
      </div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th style="width:36px;"></th>
              <th>Produit</th>
              <th class="text-right">Stock</th>
              <th class="text-right">Réservé</th>
              <th class="text-right">Disponible</th>
              <th class="text-right">Seuil</th>
              <th class="text-right" style="width:110px;">Qté à commander</th>
              <th class="text-right">Prix achat</th>
              <th class="text-right">Coût</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="produit in groupe.produits" :key="produit.produitId">
              <td><input type="checkbox" v-model="produit.selectionne" :disabled="!peutGenerer" :aria-label="'Sélectionner ' + produit.nom"></td>
              <td>
                <strong>{{ produit.nom }}</strong>
                <div style="font-size:11px;color:var(--texte-sec);">{{ produit.categorie }}</div>
              </td>
              <td class="text-right">{{ produit.stock }}</td>
              <td class="text-right">{{ produit.stockReserve }}</td>
              <td class="text-right">
                <span :style="{ color: produit.disponible <= 0 ? 'var(--rouge)' : 'var(--orange)', fontWeight: 700 }">
                  {{ produit.disponible }}
                </span>
              </td>
              <td class="text-right">{{ produit.seuilAlerte }}</td>
              <td class="text-right">
                <input
                  type="number"
                  min="1"
                  v-model.number="produit.qte"
                  :aria-label="'Quantité à commander pour ' + produit.nom"
                  style="width:88px;text-align:right;padding:6px;"
                  :disabled="!produit.selectionne || !peutGenerer"
                >
              </td>
              <td class="text-right">{{ formatMontant(produit.prixAchat) }}</td>
              <td class="text-right"><strong>{{ formatMontant(produit.qte * produit.prixAchat) }}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel" style="margin-top:16px;">
      <div class="panel-head"><h3><AppIcon name="receipt" :size="16" /> Commandes fournisseur générées</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'fournisseur' }" @click="toggleSort('fournisseur')">Fournisseur <AppIcon v-if="sortKey === 'fournisseur'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th class="text-right">Lignes</th>
              <th class="text-right"><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'total' }" @click="toggleSort('total')">Total <AppIcon v-if="sortKey === 'total'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
              <th>Statut</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="commande in sortedCommandes" :key="commande.id">
              <td>{{ formatDateCourte(commande.date) }}</td>
              <td>{{ commande.fournisseur?.nom || '—' }}</td>
              <td class="text-right">{{ commande.lignes?.length || 0 }}</td>
              <td class="text-right"><strong>{{ formatMontant(commande.total) }} FCFA</strong></td>
              <td><span class="badge" :class="classeStatut(commande)">{{ libelleStatut(commande) }}</span></td>
              <td>
                <div class="gap-8">
                  <button
                    class="btn btn-ghost btn-sm"
                    title="Imprimer le bon de commande fournisseur"
                    @click="imprimerCommande(commande)"
                  >
                    <AppIcon name="printer" :size="14" /> Imprimer
                  </button>
                  <button
                    v-if="peutRecevoir && statutDe(commande) !== 'RECEPTIONNEE'"
                    class="btn btn-nouveau btn-sm"
                    @click="openReception(commande)"
                  >
                    <AppIcon name="truck" :size="14" /> Réceptionner
                  </button>
                  <span v-else-if="peutRecevoir" style="font-size:12px;color:var(--texte-sec);">Terminée</span>
                </div>
              </td>
            </tr>
            <tr v-if="loading">
              <td colspan="7" class="text-center" style="color:var(--texte-sec);padding:18px;">Chargement des commandes…</td>
            </tr>
            <tr v-else-if="!sortedCommandes.length">
              <td colspan="7" class="text-center" style="color:var(--texte-sec);padding:18px;">
                Aucune commande fournisseur générée pour l'instant.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Réception fournisseur + scan code-barres -->
    <div class="modal-overlay" :class="{ show: showReception }">
      <div class="modal">
        <div class="modal-head">
          <h3><AppIcon name="truck" :size="16" /> Réceptionner la commande</h3>
          <button class="close-btn" aria-label="Fermer" @click="fermerReception"><AppIcon name="x" :size="18" /></button>
        </div>
        <div class="modal-body">
          <p v-if="receptionCommande" style="margin:0 0 12px;color:var(--texte-sec);font-size:13px;">
            {{ receptionCommande.fournisseur?.nom || 'Fournisseur non renseigné' }} ·
            {{ formatDateCourte(receptionCommande.date) }} ·
            {{ formatMontant(receptionCommande.total) }} FCFA
          </p>
          <div v-if="receptionErreur" class="alert alert-rouge" style="margin-bottom:12px;">
            <AppIcon name="alert-triangle" :size="16" /> {{ receptionErreur }}
          </div>
          <div class="form-group" style="margin-bottom:12px;">
            <label>Scanner un code-barres (douchette ou saisie)</label>
            <div class="row" style="gap:8px;">
              <input
                ref="scanInput"
                v-model="scanCode"
                placeholder="Ex: 6001234567890"
                aria-label="Code-barres du produit reçu"
                style="flex:1;"
                @keyup.enter="scannerCode"
              >
              <button type="button" class="btn btn-ghost btn-sm" @click="scannerCode" :disabled="!scanCode || scanEnCours">
                <AppIcon :name="scanEnCours ? 'clock' : 'search'" :size="15" /> Rechercher
              </button>
            </div>
            <span v-if="scanMessage" style="font-size:12px;color:var(--vert);">
              <AppIcon name="check-circle" :size="13" /> {{ scanMessage }}
            </span>
            <span v-if="scanErreur" class="field-error">
              <AppIcon name="alert-triangle" :size="13" /> {{ scanErreur }}
            </span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Produit</th>
                <th class="text-right">Commandé</th>
                <th class="text-right">Déjà reçu</th>
                <th class="text-right">Restant</th>
                <th class="text-right" style="width:120px;">À recevoir</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ligne in lignesReception" :key="ligne.ligneId" :class="{ 'ligne-scannee': ligne.scaneee }">
                <td><strong>{{ ligne.produitNom }}</strong></td>
                <td class="text-right">{{ ligne.qte }}</td>
                <td class="text-right">{{ ligne.qteRecue }}</td>
                <td class="text-right">{{ ligne.restant }}</td>
                <td class="text-right">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    :max="ligne.restant"
                    v-model.number="ligne.aRecevoir"
                    :disabled="ligne.restant <= 0"
                    :aria-label="'Quantité reçue pour ' + ligne.produitNom"
                    style="width:88px;text-align:right;padding:6px;"
                  >
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="fermerReception" :disabled="savingReception">Annuler</button>
          <button class="btn btn-nouveau" @click="validerReception" :disabled="savingReception || !totalARecevoir">
            <AppIcon :name="savingReception ? 'clock' : 'check-circle'" :size="15" />
            {{ savingReception ? 'Réception…' : 'Valider la réception' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue';
import api from '../../services/api';
import { formatMontant, formatDateCourte, imprimerDocument } from '../../utils/documents';
import { construireDocumentAchat, titreDocumentAchat } from '../../utils/documentsAchat';
import { useTableSort } from '../../composables/useTableSort';
import { useToast } from '../../composables/useToast';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const { toast } = useToast();
const role = computed(() => auth.user?.role);
const peutGenerer = computed(() => can(role.value, 'approvisionnements.generer'));
const peutRecevoir = computed(() => can(role.value, 'approvisionnements.recevoir'));

const entreprise = ref({});

const groupes = ref([]);
const resume = ref({ nbProduits: 0, nbFournisseurs: 0, coutTotal: 0 });
const commandesGenerees = ref([]);
const loading = ref(true);
const saving = ref(false);
const message = ref('');
const erreur = ref('');

// --- Réception fournisseur + scan code-barres ---
const showReception = ref(false);
const receptionCommande = ref(null);
const lignesReception = ref([]);
const scanCode = ref('');
const scanInput = ref(null);
const scanMessage = ref('');
const scanErreur = ref('');
const scanEnCours = ref(false);
const savingReception = ref(false);
const receptionErreur = ref('');

const totalARecevoir = computed(() =>
  lignesReception.value.reduce((s, l) => s + Math.max(0, Math.floor(Number(l.aRecevoir) || 0)), 0),
);

function statutDe(commande) {
  if (commande?.statutReception) return commande.statutReception;
  const lignes = commande?.lignes || [];
  if (!lignes.length) return 'EN_ATTENTE';
  if (lignes.every((l) => (l.qteRecue || 0) >= l.qte)) return 'RECEPTIONNEE';
  if (lignes.some((l) => (l.qteRecue || 0) > 0)) return 'PARTIELLE';
  return 'EN_ATTENTE';
}

function libelleStatut(commande) {
  return (
    {
      RECEPTIONNEE: 'Réceptionnée',
      PARTIELLE: 'Partiellement reçue',
      EN_ATTENTE: 'À réceptionner',
    }[statutDe(commande)] || 'À réceptionner'
  );
}

function classeStatut(commande) {
  return statutDe(commande) === 'RECEPTIONNEE' ? 'badge-vert' : 'badge-or';
}

const commandesColumns = {
  date: (c) => c?.date,
  fournisseur: (c) => c?.fournisseur?.nom,
  total: (c) => c?.total,
};
const { sortKey, sortDir, toggleSort, sorted: sortedCommandes } = useTableSort(commandesGenerees, commandesColumns);

const nbSelectionnes = computed(
  () => groupes.value.filter((g) => g.selectionne && g.produits.some((p) => p.selectionne && p.qte > 0)).length,
);

const coutSelectionne = computed(() =>
  groupes.value.reduce((total, groupe) => {
    if (!groupe.selectionne) return total;
    return (
      total +
      groupe.produits.reduce(
        (s, p) => (p.selectionne ? s + Number(p.qte || 0) * Number(p.prixAchat || 0) : s),
        0,
      )
    );
  }, 0),
);

onMounted(async () => {
  chargerParametres();
  await charger();
});

async function chargerParametres() {
  try {
    const { data } = await api.get('/parametres');
    entreprise.value = data || {};
  } catch {
    /* paramètres optionnels pour l'en-tête des documents */
  }
}

// Impression synchrone avec le clic (évite le blocage des pop-ups) : la
// commande chargée contient déjà ses lignes, leurs quantités reçues et le fournisseur.
function imprimerCommande(commande) {
  if (!commande?.id) return;
  try {
    imprimerDocument(construireDocumentAchat(commande, entreprise.value), titreDocumentAchat(commande));
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: 'Impossible de préparer le bon de commande.' });
  }
}

async function charger() {
  loading.value = true;
  erreur.value = '';
  try {
    const [suggestionsRes, commandesRes] = await Promise.all([
      api.get('/approvisionnements/suggestions'),
      api.get('/approvisionnements/commandes?limit=20'),
    ]);
    resume.value = suggestionsRes.data.resume || resume.value;
    groupes.value = (suggestionsRes.data.fournisseurs || []).map((groupe) => ({
      ...groupe,
      selectionne: true,
      produits: groupe.produits.map((produit) => ({
        ...produit,
        qte: produit.qteSuggeree,
        selectionne: produit.qteSuggeree > 0,
      })),
    }));
    commandesGenerees.value = commandesRes.data || [];
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les suggestions.';
  } finally {
    loading.value = false;
  }
}

function basculerGroupe(groupe) {
  groupe.selectionne = !groupe.selectionne;
  for (const produit of groupe.produits) produit.selectionne = groupe.selectionne;
}

function coutGroupe(groupe) {
  return groupe.produits.reduce(
    (s, p) => (p.selectionne ? s + Number(p.qte || 0) * Number(p.prixAchat || 0) : s),
    0,
  );
}

async function generer() {
  if (!peutGenerer.value) return;
  message.value = '';
  erreur.value = '';
  const commandes = groupes.value
    .filter((g) => g.selectionne)
    .map((groupe) => ({
      fournisseurId: groupe.fournisseurId,
      notes: `Commande automatique ${groupe.nom} — stock sous seuil`,
      lignes: groupe.produits
        .filter((p) => p.selectionne && Number(p.qte) > 0)
        .map((p) => ({
          produitId: p.produitId,
          qte: Math.round(Number(p.qte)),
          prixUnit: Number(p.prixAchat),
        })),
    }))
    .filter((commande) => commande.lignes.length);

  if (!commandes.length) {
    erreur.value = 'Sélectionnez au moins un produit à commander.';
    return;
  }

  saving.value = true;
  try {
    const { data } = await api.post('/approvisionnements/generer', { commandes });
    message.value = `${data.resume.nbCommandes} commande(s) fournisseur créée(s) pour ${formatMontant(data.resume.total)} FCFA.`;
    await charger();
    setTimeout(() => { message.value = ''; }, 6000);
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Erreur lors de la génération des commandes.';
  } finally {
    saving.value = false;
  }
}

function openReception(commande) {
  if (!peutRecevoir.value) return;
  receptionCommande.value = commande;
  receptionErreur.value = '';
  scanCode.value = '';
  scanMessage.value = '';
  scanErreur.value = '';
  lignesReception.value = (commande.lignes || []).map((l) => {
    const qteRecue = l.qteRecue || 0;
    const restant = Math.max(0, l.qte - qteRecue);
    return {
      ligneId: l.id,
      produitId: l.produitId,
      produitNom: l.produitNom,
      qte: l.qte,
      qteRecue,
      restant,
      aRecevoir: restant,
      scannee: false,
    };
  });
  showReception.value = true;
  nextTick(() => scanInput.value?.focus());
}

function fermerReception() {
  if (savingReception.value) return;
  showReception.value = false;
  receptionCommande.value = null;
}

async function scannerCode() {
  const code = String(scanCode.value || '').trim();
  if (!code || scanEnCours.value) return;
  scanMessage.value = '';
  scanErreur.value = '';
  scanEnCours.value = true;
  try {
    const { data } = await api.get(`/produits/code-barres/${encodeURIComponent(code)}`);
    const ligne = lignesReception.value.find((l) => l.produitId === data.id);
    if (!ligne) {
      scanErreur.value = `« ${data.nom} » ne fait pas partie de cette commande.`;
    } else if (ligne.restant <= 0) {
      scanErreur.value = `« ${data.nom} » est déjà entièrement reçu.`;
    } else {
      const actuel = Math.max(0, Math.floor(Number(ligne.aRecevoir) || 0));
      ligne.aRecevoir = Math.min(ligne.restant, actuel + 1);
      ligne.scaneee = true;
      scanMessage.value = `« ${data.nom} » pointé (${ligne.aRecevoir}/${ligne.restant}).`;
      setTimeout(() => { ligne.scaneee = false; }, 1500);
    }
  } catch (err) {
    scanErreur.value =
      err.response?.status === 404
        ? 'Code-barres inconnu — aucun produit ne correspond.'
        : err.response?.data?.message || 'Erreur lors du scan.';
  } finally {
    scanEnCours.value = false;
    scanCode.value = '';
    nextTick(() => scanInput.value?.focus());
  }
}

async function validerReception() {
  if (!receptionCommande.value || savingReception.value) return;
  receptionErreur.value = '';
  const qtes = {};
  for (const l of lignesReception.value) {
    const q = Math.floor(Number(l.aRecevoir) || 0);
    if (q < 0 || q > l.restant) {
      receptionErreur.value = `Quantité invalide pour ${l.produitNom} (max ${l.restant}).`;
      return;
    }
    if (q > 0) qtes[l.produitId] = q;
  }
  if (!Object.keys(qtes).length) {
    receptionErreur.value = 'Indiquez au moins une quantité reçue.';
    return;
  }
  savingReception.value = true;
  try {
    const { data } = await api.post('/approvisionnements/recevoir', {
      achatId: receptionCommande.value.id,
      qtes,
    });
    message.value =
      data.statut === 'RECEPTIONNEE'
        ? `Commande entièrement réceptionnée (${data.quantiteRecue} article(s) reçu(s)).`
        : `Réception partielle enregistrée : ${data.quantiteRecue} article(s) reçu(s), ${data.lignesRecues}/${data.totalLignes} ligne(s) complète(s).`;
    showReception.value = false;
    receptionCommande.value = null;
    await charger();
    setTimeout(() => { message.value = ''; }, 6000);
  } catch (err) {
    receptionErreur.value = err.response?.data?.message || 'Erreur lors de la réception.';
  } finally {
    savingReception.value = false;
  }
}
</script>

<style scoped>
.ligne-scannee {
  background: rgba(74, 222, 128, 0.14);
  transition: background 0.2s ease;
}
</style>
