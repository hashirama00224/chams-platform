<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <input class="search-bar" placeholder="Rechercher une proforma..." v-model="recherche">
        <select v-model="filtreStatut" aria-label="Filtrer par statut" class="search-bar" style="min-width:160px;">
          <option value="">Tous les statuts</option>
          <option value="EN_ATTENTE">En attente</option>
          <option value="ACCEPTEE">Acceptée</option>
          <option value="REFUSEE">Refusée</option>
          <option value="EXPIREE">Expirée</option>
        </select>
      </div>
      <button v-if="peutGerer" class="btn btn-nouveau" @click="ouvrirCreation"><AppIcon name="plus" :size="15" /> Nouvelle proforma</button>
    </div>

    <div v-if="message" class="alert alert-vert" style="margin-bottom:16px;"><AppIcon name="check-circle" :size="16" /> {{ message }}</div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>

    <div class="stat-row" style="margin-bottom:16px;">
      <div class="stat-item"><div class="val">{{ proformas.length }}</div><div class="lbl">Proformas</div></div>
      <div class="stat-item"><div class="val">{{ enAttente }}</div><div class="lbl">En attente</div></div>
      <div class="stat-item"><div class="val">{{ acceptees }}</div><div class="lbl">Acceptées</div></div>
      <div class="stat-item"><div class="val">{{ formatMontant(totalEnAttente) }}</div><div class="lbl">Montant en attente (FCFA)</div></div>
    </div>

    <div class="panel">
      <TableSkeleton v-if="loading" :rows="6" :cols="6" label="Chargement des proformas…" />
      <table v-else v-mobile-cards="['Client', 'Total', 'Statut']">
        <thead>
          <tr><th>Référence</th><th>Date</th><th>Client</th><th>Total</th><th>Validité</th><th>Statut</th><th>Actions</th></tr>
        </thead>
        <tbody>
          <tr v-for="pf in proformasFiltrees" :key="pf.id">
            <td><strong>{{ pf.ref }}</strong></td>
            <td>{{ formatDateCourte(pf.date) }}</td>
            <td>{{ pf.client?.nom || '—' }}</td>
            <td><strong>{{ formatMontant(pf.total) }} FCFA</strong></td>
            <td>
              {{ pf.validite }} jours
              <small style="color:var(--texte-sec);display:block;">exp. {{ formatDateCourte(dateExpiration(pf)) }}</small>
            </td>
            <td><span class="badge" :class="badgeStatut(statutAffiche(pf))">{{ libelleStatut(statutAffiche(pf)) }}</span></td>
            <td class="gap-8" style="flex-wrap:wrap;">
              <button class="btn btn-view btn-sm" @click="ouvrirApercu(pf)"><AppIcon name="eye" :size="15" /> Voir</button>
              <template v-if="peutGerer">
                <button
                  v-if="!pf.commandeGenereeId"
                  class="btn btn-edit btn-sm"
                  @click="ouvrirEdition(pf)"
                ><AppIcon name="pencil" :size="16" /> Modifier</button>
                <button
                  v-if="!pf.commandeGenereeId"
                  class="btn btn-view btn-sm"
                  @click="convertir(pf)"
                ><AppIcon name="cart" :size="16" /> Commander</button>
                <button
                  v-if="!pf.commandeGenereeId && peutSupprimer"
                  class="btn btn-delete btn-sm"
                  @click="supprimer(pf)"
                ><AppIcon name="trash" :size="16" /></button>
              </template>
              <span v-if="pf.commandeGenereeId" class="badge badge-vert" style="align-self:center;">Convertie</span>
            </td>
          </tr>
          <tr v-if="!proformasFiltrees.length">
            <td colspan="7">
              <BaseEmptyState
                compact
                :icon="recherche || filtreStatut ? 'search' : 'receipt'"
                :title="recherche || filtreStatut ? 'Aucune proforma trouvée' : 'Aucune proforma enregistrée'"
                :text="recherche || filtreStatut ? 'Aucun résultat pour ces critères. Essayez une autre référence, un client ou un statut.' : 'Créez votre premier devis client et convertissez-le en commande en un clic.'"
              >
                <button v-if="recherche || filtreStatut" type="button" class="btn btn-ghost btn-sm" @click="recherche = ''; filtreStatut = ''">
                  <AppIcon name="x" :size="14" /> Réinitialiser les filtres
                </button>
                <button v-else-if="peutGerer" type="button" class="btn btn-nouveau btn-sm" @click="ouvrirCreation">
                  <AppIcon name="plus" :size="14" /> Nouvelle proforma
                </button>
              </BaseEmptyState>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- MODAL FORMULAIRE -->
    <div class="modal-overlay" :class="{ show: showForm }">
      <div class="modal" style="width:900px;max-width:96vw;">
        <div class="modal-head">
          <h3><AppIcon :name="edition ? 'pencil' : 'receipt'" :size="16" /> {{ edition ? 'Modifier la proforma ' + form.ref : 'Nouvelle facture proforma' }}</h3>
          <button class="close-btn" aria-label="Fermer" @click="fermerForm"><AppIcon name="x" :size="18" /></button>
        </div>
        <div class="modal-body">
          <div v-if="modalError" class="alert alert-rouge" style="margin-bottom:14px;"><AppIcon name="alert-triangle" :size="16" /> {{ modalError }}</div>
          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">1</span> Informations générales</div>
            <div class="form-grid form-grid-2">
              <div class="form-group" :class="{ 'has-error': fieldErrors.clientId }">
                <label>Client *</label>
                <select v-model="form.clientId" :aria-invalid="fieldErrors.clientId ? 'true' : 'false'" @change="fieldErrors.clientId = ''">
                  <option value="">— Choisir un client —</option>
                  <option v-for="c in clients" :key="c.id" :value="c.id">{{ c.nom }} ({{ c.type }})</option>
                </select>
                <span v-if="fieldErrors.clientId" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.clientId }}</span>
              </div>
              <div class="form-group" :class="{ 'has-error': fieldErrors.date }">
                <label>Date *</label>
                <input type="date" v-model="form.date" :aria-invalid="fieldErrors.date ? 'true' : 'false'" @input="fieldErrors.date = ''">
                <span v-if="fieldErrors.date" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.date }}</span>
              </div>
              <div class="form-group"><label>Validité de l'offre (jours)</label><input type="number" v-model.number="form.validite" min="1"></div>
              <div class="form-group"><label>Référence</label><input type="text" :value="form.ref || 'Auto-générée'" readonly style="background:var(--gris-clair);"></div>
              <div class="form-group">
                <label>Statut</label>
                <select v-model="form.statut">
                  <option value="EN_ATTENTE">En attente</option>
                  <option value="ACCEPTEE">Acceptée</option>
                  <option value="REFUSEE">Refusée</option>
                </select>
              </div>
            </div>
          </div>

          <div class="form-section" :class="{ 'has-error': fieldErrors.lignes }">
            <div class="form-section-title"><span class="form-section-step">2</span> Produits proposés</div>
            <div style="display:flex;justify-content:flex-end;margin-bottom:8px;">
              <button type="button" class="btn btn-ghost btn-sm" @click="ajouterLigne"><AppIcon name="plus" :size="14" /> Ajouter un produit</button>
            </div>

            <div v-for="(ligne, i) in form.lignes" :key="i" class="proforma-line">
              <select v-model="ligne.produitId" @change="selectionnerProduit(i)" style="padding:8px;border:1.5px solid var(--gris-bord);border-radius:7px;font-size:13px;">
                <option value="">— Produit —</option>
                <option v-for="p in produits" :key="p.id" :value="p.id">{{ p.nom }}</option>
              </select>

              <select v-model="ligne.typePrix" @change="changerTypePrix(i)" style="padding:8px;border:1.5px solid var(--gris-bord);border-radius:7px;font-size:12px;">
                <option value="public">Prix public</option>
                <option value="gros">Prix gros</option>
              </select>

              <input type="number" v-model.number="ligne.qte" min="1" placeholder="Qté" style="padding:8px;border:1.5px solid var(--gris-bord);border-radius:7px;font-size:13px;">

              <input type="number" v-model.number="ligne.prixUnit" min="0" placeholder="Prix unit." style="padding:8px;border:1.5px solid var(--gris-bord);border-radius:7px;font-size:13px;">

              <button type="button" class="btn btn-delete btn-sm" aria-label="Supprimer la ligne" @click="supprimerLigne(i)">
                <AppIcon name="trash" :size="14" />
              </button>
            </div>

            <p v-if="!form.lignes.length" style="font-size:13px;color:var(--texte-sec);padding:12px 14px;border:1px dashed var(--glass-border);border-radius:var(--r-sm);text-align:center;">
              Aucun produit ajouté. Cliquez sur « Ajouter un produit » pour commencer.
            </p>
            <span v-if="fieldErrors.lignes" class="field-error"><AppIcon name="alert-triangle" :size="13" /> {{ fieldErrors.lignes }}</span>
          </div>

          <div class="form-section">
            <div class="form-section-title"><span class="form-section-step">3</span> Remise, total & conditions</div>
            <p class="form-section-desc">Sous-total produits : {{ formatMontant(sousTotal) }} FCFA</p>
            <div class="form-grid form-grid-2">
              <div class="form-group"><label>Remise (FCFA)</label><input type="number" v-model.number="form.remise" min="0"></div>
              <div class="form-group"><label>Total proforma</label><input type="text" :value="formatMontant(totalProforma) + ' FCFA'" readonly class="proforma-total-readonly"></div>
            </div>
            <div class="form-group" style="margin-top:10px;">
              <label>Conditions / Notes</label>
              <textarea v-model="form.notes" placeholder="Ex: Livraison sous 48h après confirmation. Paiement à la livraison."></textarea>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="fermerForm" :disabled="saving">Annuler</button>
          <button class="btn btn-nouveau" @click="enregistrer" :disabled="saving">
            <AppIcon :name="saving ? 'clock' : 'save'" :size="15" />
            {{ saving ? 'Enregistrement…' : (edition ? 'Enregistrer les modifications' : 'Enregistrer la proforma') }}
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL APERÇU -->
    <div class="modal-overlay" :class="{ show: showApercu }">
      <div class="modal" style="width:820px;max-width:96vw;">
        <div class="modal-head">
          <h3><AppIcon name="receipt" :size="16" /> Aperçu — {{ apercu?.ref }}</h3>
          <div class="gap-8">
            <button class="btn btn-nouveau btn-sm" @click="imprimerApercu"><AppIcon name="printer" :size="15" /> Imprimer / PDF</button>
            <button class="close-btn" aria-label="Fermer" @click="fermerApercu"><AppIcon name="x" :size="18" /></button>
          </div>
        </div>
        <div class="modal-body" style="background:var(--gris-bg);">
          <div v-if="apercu" ref="zoneApercu" class="paper-doc" style="padding:24px;font-family:'Segoe UI',Arial,sans-serif;max-width:680px;margin:0 auto;background:white;color:#263238;border-radius:8px;">
            <div class="doc-header" style="margin-bottom:20px;padding-bottom:16px;border-bottom:3px solid #0D47A1;">
              <div style="display:flex;align-items:center;gap:12px;">
                <img :src="logo" alt="Logo" style="width:64px;height:64px;object-fit:contain;">
                <div>
                  <div style="font-size:21px;font-weight:900;color:#0D47A1;letter-spacing:1px;">{{ entreprise.nomEntreprise || 'CHAMS ENTREPRISE GROUPS' }}</div>
                  <div style="font-size:12px;color:#546E7A;">{{ entreprise.slogan || 'Société de distribution' }}</div>
                  <div style="font-size:12px;color:#546E7A;">{{ entreprise.adresse || 'Abidjan, Côte d’Ivoire' }}</div>
                  <div v-if="entreprise.telephone" style="font-size:12px;color:#546E7A;">Tél : {{ entreprise.telephone }}</div>
                  <div v-if="entreprise.rccm" style="font-size:11px;color:#90A4AE;">RCCM : {{ entreprise.rccm }}</div>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:18px;font-weight:700;color:#0D47A1;">FACTURE PROFORMA</div>
                <div style="font-size:13px;margin-top:4px;"><strong>Réf :</strong> {{ apercu.ref }}</div>
                <div style="font-size:13px;"><strong>Date :</strong> {{ formatDateCourte(apercu.date) }}</div>
                <div style="font-size:13px;color:#E65100;"><strong>Valide jusqu'au :</strong> {{ formatDateCourte(dateExpiration(apercu)) }}</div>
              </div>
            </div>

            <div style="background:#E3F2FD;padding:14px;border-radius:8px;margin-bottom:20px;">
              <div style="font-size:11px;font-weight:700;color:#1565C0;margin-bottom:8px;text-transform:uppercase;">Destinataire</div>
              <div style="font-weight:700;font-size:14px;">{{ apercu.client?.nom || '—' }}</div>
              <div style="font-size:12px;color:#546E7A;margin-top:4px;">{{ apercu.client?.type || '' }}</div>
              <div style="font-size:12px;color:#546E7A;">{{ apercu.client?.adresse || '' }}</div>
              <div style="font-size:12px;color:#546E7A;">{{ apercu.client?.tel || '' }}</div>
            </div>

            <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
              <thead>
                <tr style="background:#1565C0;color:white;">
                  <th style="padding:10px 12px;text-align:left;font-size:12px;">Produit</th>
                  <th style="padding:10px 12px;text-align:center;font-size:12px;">Type prix</th>
                  <th style="padding:10px 12px;text-align:center;font-size:12px;">Qté</th>
                  <th style="padding:10px 12px;text-align:right;font-size:12px;">Prix unit.</th>
                  <th style="padding:10px 12px;text-align:right;font-size:12px;">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(l, i) in apercu.lignes" :key="l.id" :style="{ background: i % 2 === 0 ? 'white' : '#F4F6F9' }">
                  <td style="padding:9px 12px;font-size:13px;border-bottom:1px solid #ECEFF1;">{{ l.produitNom }}</td>
                  <td style="padding:9px 12px;text-align:center;border-bottom:1px solid #ECEFF1;">
                    <span :style="{ background: l.typePrix === 'gros' ? '#FFF9C4' : '#E3F2FD', color: l.typePrix === 'gros' ? '#E65100' : '#1565C0', padding: '2px 8px', borderRadius: '10px', fontWeight: 600, fontSize: '11px' }">
                      {{ l.typePrix === 'gros' ? 'Prix gros' : 'Prix public' }}
                    </span>
                  </td>
                  <td style="padding:9px 12px;text-align:center;font-size:13px;border-bottom:1px solid #ECEFF1;">{{ l.qte }}</td>
                  <td style="padding:9px 12px;text-align:right;font-size:13px;border-bottom:1px solid #ECEFF1;">{{ formatMontant(l.prixUnit) }} FCFA</td>
                  <td style="padding:9px 12px;text-align:right;font-size:13px;font-weight:700;border-bottom:1px solid #ECEFF1;">{{ formatMontant(l.qte * l.prixUnit) }} FCFA</td>
                </tr>
              </tbody>
            </table>

            <div style="display:flex;justify-content:flex-end;margin-bottom:20px;">
              <div class="doc-totals">
                <div style="display:flex;justify-content:space-between;padding:8px 12px;background:#F4F6F9;border-radius:6px 6px 0 0;font-size:13px;">
                  <span>Sous-total</span><span>{{ formatMontant(apercu.subtotal) }} FCFA</span>
                </div>
                <div v-if="apercu.remise > 0" style="display:flex;justify-content:space-between;padding:8px 12px;background:#FFF9C4;font-size:13px;">
                  <span>Remise</span><span>- {{ formatMontant(apercu.remise) }} FCFA</span>
                </div>
                <div style="display:flex;justify-content:space-between;padding:12px;background:#0D47A1;border-radius:0 0 6px 6px;color:white;font-weight:700;font-size:16px;">
                  <span>TOTAL</span><span>{{ formatMontant(apercu.total) }} FCFA</span>
                </div>
              </div>
            </div>

            <div v-if="apercu.notes" style="background:#FFF9C4;padding:12px;border-radius:8px;font-size:12px;margin-bottom:16px;">
              <strong>Conditions :</strong> {{ apercu.notes }}
            </div>

            <div style="text-align:center;margin-top:20px;font-size:11px;color:#90A4AE;border-top:1px solid #ECEFF1;padding-top:12px;">
              Document non contractuel — Cette proforma est valable {{ apercu.validite }} jours à compter de sa date d'émission.<br>
              {{ entreprise.nomEntreprise || 'CHAMS ENTREPRISE GROUPS' }} — {{ entreprise.adresse || 'Abidjan, Côte d’Ivoire' }}
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" @click="fermerApercu">Fermer</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import {
  formatMontant,
  formatDateCourte,
  imprimerDocument,
  urlLogoAbsolue,
} from '../../utils/documents';
import { useConfirm } from '../../composables/useConfirm';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';

const { confirm } = useConfirm();

const proformas = ref([]);
const loading = ref(true);
const utilisateur = ref(JSON.parse(localStorage.getItem('user') || 'null'));
const peutGerer = computed(() => ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR', 'COMMERCIAL'].includes(utilisateur.value?.role));
const peutSupprimer = computed(() => ['SUPER_ADMIN', 'ADMIN', 'DIRECTEUR'].includes(utilisateur.value?.role));
const clients = ref([]);
const produits = ref([]);
const entreprise = ref({});
const logo = ref(urlLogoAbsolue());
const recherche = ref('');
const filtreStatut = ref('');
const showForm = ref(false);
const showApercu = ref(false);
const edition = ref(null);
const apercu = ref(null);
const zoneApercu = ref(null);
const saving = ref(false);
const message = ref('');
const erreur = ref('');
const modalError = ref('');
const fieldErrors = ref({});
const form = ref(videForm());

const sousTotal = computed(() =>
  (form.value.lignes || []).reduce(
    (s, l) => s + Number(l.qte || 0) * Number(l.prixUnit || 0),
    0,
  ),
);
const totalProforma = computed(() =>
  Math.max(0, sousTotal.value - Number(form.value.remise || 0)),
);

const enAttente = computed(() => proformas.value.filter((p) => statutAffiche(p) === 'EN_ATTENTE').length);
const acceptees = computed(() => proformas.value.filter((p) => p.statut === 'ACCEPTEE').length);
const totalEnAttente = computed(() =>
  proformas.value.filter((p) => statutAffiche(p) === 'EN_ATTENTE').reduce((s, p) => s + Number(p.total || 0), 0),
);

const proformasFiltrees = computed(() => {
  let liste = proformas.value;
  if (filtreStatut.value) liste = liste.filter((p) => statutAffiche(p) === filtreStatut.value);
  const q = recherche.value.trim().toLowerCase();
  if (q) {
    liste = liste.filter((p) =>
      `${p.ref} ${p.client?.nom || ''} ${p.notes || ''}`.toLowerCase().includes(q),
    );
  }
  return liste;
});

onMounted(async () => {
  try {
    const { data } = await api.get('/parametres');
    entreprise.value = data;
    logo.value = urlLogoAbsolue(data.logoUrl);
  } catch {
    /* optionnel */
  }
  await Promise.all([chargerProformas(), chargerClients(), chargerProduits()]);
});

function videForm() {
  return {
    ref: '',
    clientId: '',
    date: new Date().toISOString().slice(0, 10),
    validite: 15,
    remise: 0,
    notes: '',
    statut: 'EN_ATTENTE',
    lignes: [],
  };
}

async function chargerProformas() {
  loading.value = true;
  try {
    const { data } = await api.get('/proformas?limit=200');
    proformas.value = data.data || [];
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les proformas.';
  } finally {
    loading.value = false;
  }
}

async function chargerClients() {
  try {
    const { data } = await api.get('/clients?limit=300');
    clients.value = data.data || [];
  } catch {
    clients.value = [];
  }
}

async function chargerProduits() {
  try {
    const { data } = await api.get('/produits?limit=500');
    produits.value = data.data || [];
  } catch {
    produits.value = [];
  }
}

function ouvrirCreation() {
  edition.value = null;
  form.value = videForm();
  form.value.lignes = [{ produitId: '', typePrix: 'public', qte: 1, prixUnit: 0 }];
  erreur.value = '';
  modalError.value = '';
  fieldErrors.value = {};
  showForm.value = true;
}

function ouvrirEdition(pf) {
  edition.value = pf.id;
  modalError.value = '';
  fieldErrors.value = {};
  form.value = {
    ref: pf.ref,
    clientId: pf.clientId,
    date: String(pf.date).slice(0, 10),
    validite: pf.validite || 15,
    remise: Number(pf.remise || 0),
    notes: pf.notes || '',
    statut: pf.statut || 'EN_ATTENTE',
    lignes: (pf.lignes || []).map((l) => ({
      produitId: l.produitId,
      typePrix: l.typePrix === 'gros' ? 'gros' : 'public',
      qte: l.qte,
      prixUnit: Number(l.prixUnit || 0),
    })),
  };
  erreur.value = '';
  showForm.value = true;
}

function fermerForm() {
  if (saving.value) return;
  showForm.value = false;
  edition.value = null;
  modalError.value = '';
  fieldErrors.value = {};
}

function ajouterLigne() {
  form.value.lignes.push({ produitId: '', typePrix: 'public', qte: 1, prixUnit: 0 });
}

function supprimerLigne(index) {
  form.value.lignes.splice(index, 1);
}

function produitParId(id) {
  return produits.value.find((p) => p.id === id);
}

function selectionnerProduit(index) {
  const ligne = form.value.lignes[index];
  const produit = produitParId(ligne.produitId);
  if (!produit) {
    ligne.prixUnit = 0;
    return;
  }
  ligne.prixUnit = ligne.typePrix === 'gros'
    ? Number(produit.prixGros || produit.prixAchat || 0)
    : Number(produit.prixVente || 0);
}

function changerTypePrix(index) {
  const ligne = form.value.lignes[index];
  const produit = produitParId(ligne.produitId);
  if (!produit) return;
  ligne.prixUnit = ligne.typePrix === 'gros'
    ? Number(produit.prixGros || produit.prixAchat || 0)
    : Number(produit.prixVente || 0);
}

async function enregistrer() {
  if (saving.value) return;
  erreur.value = '';
  message.value = '';
  modalError.value = '';
  const errors = {};
  if (!form.value.clientId) errors.clientId = 'Choisissez un client pour cette proforma.';
  if (!form.value.date) errors.date = 'Renseignez une date.';
  const lignes = form.value.lignes
    .filter((l) => l.produitId && Number(l.qte) > 0)
    .map((l) => {
      const produit = produitParId(l.produitId);
      return {
        produitId: l.produitId,
        produitNom: produit?.nom || '',
        qte: Math.round(Number(l.qte)),
        prixUnit: Math.round(Number(l.prixUnit || 0)),
        typePrix: l.typePrix,
      };
    });
  if (!lignes.length) errors.lignes = 'Ajoutez au moins un produit avec une quantité valide.';
  fieldErrors.value = errors;
  if (Object.keys(errors).length) {
    modalError.value = 'Veuillez corriger les champs signalés ci-dessous.';
    return;
  }

  saving.value = true;
  try {
    const payload = {
      clientId: form.value.clientId,
      date: form.value.date,
      validite: Number(form.value.validite) || 15,
      remise: Number(form.value.remise) || 0,
      notes: form.value.notes,
      statut: form.value.statut,
      lignes,
    };

    if (edition.value) {
      await api.patch(`/proformas/${edition.value}`, payload);
      message.value = 'Proforma modifiée avec succès.';
    } else {
      await api.post('/proformas', payload);
      message.value = 'Proforma enregistrée avec succès.';
    }
    fermerForm();
    await chargerProformas();
    setTimeout(() => { message.value = ''; }, 4000);
  } catch (err) {
    modalError.value = err.response?.data?.message || 'Erreur lors de l’enregistrement.';
  } finally {
    saving.value = false;
  }
}

async function convertir(pf) {
  const ok = await confirm({ message: `Convertir la proforma ${pf.ref} en commande ferme ?\nLe stock sera réservé.` });
  if (!ok) return;
  erreur.value = '';
  try {
    const { data } = await api.post(`/proformas/${pf.id}/convertir`);
    message.value = `Commande ${data.num} créée à partir de la proforma ${pf.ref}.`;
    await chargerProformas();
    setTimeout(() => { message.value = ''; }, 6000);
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Erreur lors de la conversion.';
  }
}

async function supprimer(pf) {
  const ok = await confirm({ message: `Supprimer définitivement la proforma ${pf.ref} ?` });
  if (!ok) return;
  erreur.value = '';
  try {
    await api.delete(`/proformas/${pf.id}`);
    message.value = `Proforma ${pf.ref} supprimée.`;
    await chargerProformas();
    setTimeout(() => { message.value = ''; }, 4000);
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Erreur lors de la suppression.';
  }
}

function ouvrirApercu(pf) {
  apercu.value = pf;
  showApercu.value = true;
}

function fermerApercu() {
  showApercu.value = false;
  apercu.value = null;
}

function imprimerApercu() {
  if (!zoneApercu.value || !apercu.value) return;
  imprimerDocument(zoneApercu.value.outerHTML, `Facture proforma ${apercu.value.ref}`);
}

function dateExpiration(pf) {
  const date = new Date(pf.date);
  date.setDate(date.getDate() + Number(pf.validite || 0));
  return date.toISOString();
}

function statutAffiche(pf) {
  if (pf.statut === 'EN_ATTENTE' && new Date() > new Date(dateExpiration(pf))) return 'EXPIREE';
  return pf.statut;
}

function libelleStatut(statut) {
  const map = {
    EN_ATTENTE: 'En attente',
    ACCEPTEE: 'Acceptée',
    REFUSEE: 'Refusée',
    EXPIREE: 'Expirée',
  };
  return map[statut] || statut;
}

function badgeStatut(statut) {
  const map = {
    EN_ATTENTE: 'badge-or',
    ACCEPTEE: 'badge-vert',
    REFUSEE: 'badge-rouge',
    EXPIREE: 'badge-gris',
  };
  return map[statut] || 'badge-gris';
}
</script>
