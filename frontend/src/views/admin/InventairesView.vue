<template>
  <div>
    <!-- ===================== LISTE DES INVENTAIRES ===================== -->
    <template v-if="!selectionne">
      <div class="toolbar">
        <div>
          <h2 class="section-title" style="margin:0;"><AppIcon name="clipboard" :size="20" /> Inventaires physiques</h2>
          <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
            Comptez les quantités réelles en stock, constatez les écarts et ajustez le stock en toute traçabilité.
          </p>
        </div>
        <div class="gap-8">
          <button type="button" class="btn btn-ghost" @click="chargerListe" :disabled="loading">
            <AppIcon name="refresh" :size="15" /> Actualiser
          </button>
          <button v-if="peutGerer" type="button" class="btn btn-nouveau" @click="ouvrirCreation">
            <AppIcon name="plus" :size="15" /> Nouvel inventaire
          </button>
        </div>
      </div>

      <div class="panel" style="margin-bottom:16px;">
        <div class="panel-body" style="padding:16px;">
          <div class="inv-filtres">
            <div class="form-group">
              <label for="inv-recherche">Recherche</label>
              <input id="inv-recherche" type="search" v-model="filtres.search" placeholder="N°, libellé, catégorie…">
            </div>
            <div class="form-group">
              <label for="inv-statut">Statut</label>
              <select id="inv-statut" v-model="filtres.statut">
                <option value="">Tous les statuts</option>
                <option value="EN_COURS">En cours</option>
                <option value="VALIDE">Validé</option>
                <option value="ANNULE">Annulé</option>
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

      <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;">
        <AppIcon name="alert-triangle" :size="16" /> {{ erreur }}
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3><AppIcon name="clipboard" :size="16" /> Campagnes d'inventaire</h3>
          <span v-if="total" style="font-size:12px;color:var(--texte-sec);">{{ total }} inventaire(s)</span>
        </div>
        <div class="panel-body" style="padding:0;">
          <table v-mobile-cards="['N°', 'Statut', 'Valorisation nette']">
            <thead>
              <tr>
                <th>N°</th>
                <th>Libellé / portée</th>
                <th>Statut</th>
                <th>Avancement</th>
                <th class="text-right">Écarts</th>
                <th class="text-right">Valorisation nette</th>
                <th>Ouvert le</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="inv in inventaires" :key="inv.id">
                <td><strong>{{ inv.num }}</strong></td>
                <td>
                  <strong>{{ inv.libelle || 'Inventaire' }}</strong>
                  <div style="font-size:11px;color:var(--texte-sec);">{{ libellePortee(inv) }}</div>
                </td>
                <td>
                  <span class="badge" :class="classeStatutInventaire(inv.statut)">{{ libelleStatutInventaire(inv.statut) }}</span>
                </td>
                <td style="white-space:nowrap;">{{ inv.stats?.nbComptes || 0 }} / {{ inv.stats?.nbLignes || 0 }} comptés</td>
                <td class="text-right">{{ inv.stats?.nbEcarts || 0 }}</td>
                <td class="text-right" style="white-space:nowrap;">
                  <strong :style="{ color: couleurEcart(inv.stats?.valorisationNette) }">{{ formaterMontantSigne(inv.stats?.valorisationNette || 0) }}</strong>
                </td>
                <td style="white-space:nowrap;">{{ formatDateHeure(inv.createdAt) }}</td>
                <td>
                  <div class="gap-8">
                    <button type="button" class="btn btn-ghost btn-sm" @click="ouvrirDetail(inv.id)">
                      <AppIcon name="eye" :size="15" /> Ouvrir
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="loading">
                <td colspan="8" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des inventaires…</td>
              </tr>
              <tr v-else-if="!inventaires.length">
                <td colspan="8">
                  <BaseEmptyState
                    compact
                    icon="clipboard"
                    title="Aucun inventaire physique"
                    :text="filtresActifs ? 'Aucun inventaire ne correspond à ces filtres.' : 'Ouvrez un inventaire pour compter vos produits et ajuster les écarts.'"
                  >
                    <button v-if="filtresActifs" type="button" class="btn btn-ghost btn-sm" @click="reinitialiserFiltres">
                      <AppIcon name="x" :size="14" /> Effacer les filtres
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
      </div>
    </template>

    <!-- ===================== DÉTAIL D'UN INVENTAIRE ===================== -->
    <template v-else>
      <div class="toolbar">
        <div>
          <button type="button" class="btn btn-ghost btn-sm" style="margin-bottom:10px;" @click="retourListe">
            <AppIcon name="arrow-left" :size="14" /> Retour aux inventaires
          </button>
          <h2 class="section-title" style="margin:0;">
            {{ selectionne.num }} — {{ selectionne.libelle || 'Inventaire' }}
            <span class="badge" :class="classeStatutInventaire(selectionne.statut)" style="vertical-align:middle;margin-left:6px;">
              {{ libelleStatutInventaire(selectionne.statut) }}
            </span>
          </h2>
          <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
            {{ libellePortee(selectionne) }} · ouvert le {{ formatDateHeure(selectionne.createdAt) }} par {{ nomUtilisateur(selectionne.utilisateur) }}
            <template v-if="selectionne.statut === 'VALIDE'">
              · validé le {{ formatDateHeure(selectionne.valideAt) }} par {{ nomUtilisateur(selectionne.validePar) }}
            </template>
          </p>
        </div>
        <div class="gap-8 inv-actions">
          <button
            type="button"
            class="btn btn-ghost"
            title="Imprimer une fiche vierge pour le comptage physique"
            @click="imprimerFiche"
          >
            <AppIcon name="printer" :size="15" /> Fiche de comptage
          </button>
          <button
            v-if="selectionne.statut === 'VALIDE'"
            type="button"
            class="btn btn-ghost"
            title="Imprimer le procès-verbal d'inventaire"
            @click="imprimerPv"
          >
            <AppIcon name="printer" :size="15" /> PV d'inventaire
          </button>
          <button v-if="editable" type="button" class="btn btn-ghost" @click="ouvrirEdition">
            <AppIcon name="pencil" :size="15" /> Modifier
          </button>
          <button v-if="editable" type="button" class="btn btn-nouveau" :disabled="actionEnCours" @click="validerInventaire">
            <AppIcon name="check" :size="15" /> Valider l'inventaire
          </button>
          <button v-if="editable" type="button" class="btn btn-ghost" :disabled="actionEnCours" @click="annulerInventaire">
            <AppIcon name="x" :size="15" /> Annuler
          </button>
          <button v-if="supprimable" type="button" class="btn btn-delete" :disabled="actionEnCours" @click="supprimerInventaire">
            <AppIcon name="trash" :size="15" /> Supprimer
          </button>
        </div>
      </div>

      <div v-if="selectionne.statut === 'EN_COURS'" class="alert alert-bleu" style="margin-bottom:16px;">
        <AppIcon name="info" :size="16" />
        <span>
          Saisissez les quantités physiquement comptées, puis validez l'inventaire pour ajuster le stock.
          Les lignes laissées vides ne seront pas modifiées.
        </span>
      </div>
      <div v-else-if="selectionne.statut === 'VALIDE'" class="alert alert-vert" style="margin-bottom:16px;">
        <AppIcon name="check" :size="16" />
        <span>Inventaire validé : les écarts ont été ajustés en stock et tracés dans l'historique des mouvements.</span>
      </div>
      <div v-else class="alert alert-or" style="margin-bottom:16px;">
        <AppIcon name="x" :size="16" />
        <span>Inventaire annulé : aucun stock n'a été ajusté.</span>
      </div>

      <div class="stat-row" style="margin-bottom:16px;">
        <div class="stat-item">
          <div class="val">{{ resume.nbLignes }}</div>
          <div class="lbl">Produits à compter</div>
        </div>
        <div class="stat-item">
          <div class="val">{{ resume.nbComptes }} <small style="font-size:12px;color:var(--texte-sec);">/ {{ resume.nbLignes }}</small></div>
          <div class="lbl">Lignes comptées</div>
        </div>
        <div class="stat-item">
          <div class="val">{{ resume.nbEcarts }}</div>
          <div class="lbl">Écarts ({{ resume.nbSurplus }} en plus, {{ resume.nbManquants }} en moins)</div>
        </div>
        <div class="stat-item">
          <div class="val" :style="{ color: couleurEcart(resume.valorisationNette) }">{{ formaterMontantSigne(resume.valorisationNette) }}</div>
          <div class="lbl">Valorisation nette des écarts</div>
        </div>
      </div>

      <div v-if="selectionne.notes" class="panel" style="margin-bottom:16px;">
        <div class="panel-body" style="padding:14px 16px;font-size:13px;">
          <strong style="color:var(--texte-sec);">Notes / consignes :</strong> {{ selectionne.notes }}
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3><AppIcon name="package" :size="16" /> Lignes d'inventaire</h3>
          <span style="font-size:12px;color:var(--texte-sec);">
            {{ resume.nbComptes }} / {{ resume.nbLignes }} comptées
            <template v-if="selectionne.statut === 'EN_COURS'"> · les modifications sont enregistrées automatiquement</template>
          </span>
        </div>
        <div class="panel-body" style="padding:0;">
          <table v-mobile-cards="['Produit', 'Stock théorique', 'Quantité comptée', 'Écart']">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Catégorie</th>
                <th class="text-right">Stock théorique</th>
                <th class="text-right">Quantité comptée</th>
                <th class="text-right">Écart</th>
                <th class="text-right">Valorisation écart</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ligne in selectionne.lignes" :key="ligne.id">
                <td>
                  <strong>{{ ligne.produitNom }}</strong>
                  <div v-if="ligne.produitRef || ligne.codeBarres" style="font-size:11px;color:var(--texte-sec);">
                    {{ [ligne.produitRef, ligne.codeBarres].filter(Boolean).join(' · ') }}
                  </div>
                </td>
                <td style="font-size:12px;color:var(--texte-sec);">{{ ligne.categorie || '—' }}</td>
                <td class="text-right" style="white-space:nowrap;">
                  <strong>{{ ligne.stockTheorique }}</strong>
                  <small v-if="ligne.unite" style="color:var(--texte-sec);"> {{ ligne.unite }}</small>
                  <div style="font-size:11px;color:var(--texte-sec);">{{ formatMontant(ligne.prixAchat) }} FCFA / unité</div>
                </td>
                <td class="text-right">
                  <input
                    v-if="editable"
                    v-model="ligne.saisie"
                    type="number"
                    min="0"
                    step="1"
                    inputmode="numeric"
                    class="inv-input-comptage"
                    :disabled="ligneEnCours === ligne.id"
                    :aria-label="`Quantité comptée pour ${ligne.produitNom}`"
                    placeholder="—"
                    @change="enregistrerLigne(ligne)"
                    @keydown.enter.prevent="$event.target.blur()"
                  >
                  <strong v-else>{{ estLigneComptee(ligne) ? ligne.stockCompte : '—' }}</strong>
                </td>
                <td class="text-right" style="white-space:nowrap;">
                  <strong v-if="estLigneComptee(ligne)" :style="{ color: couleurEcart(ecartDe(ligne)) }">
                    {{ formaterEcart(ecartDe(ligne)) }}
                  </strong>
                  <span v-else style="color:var(--texte-sec);">—</span>
                </td>
                <td class="text-right" style="white-space:nowrap;">
                  <strong v-if="estLigneComptee(ligne)" :style="{ color: couleurEcart(valoriserEcart(ligne)) }">
                    {{ formaterMontantSigne(valoriserEcart(ligne)) }}
                  </strong>
                  <span v-else style="color:var(--texte-sec);">—</span>
                </td>
              </tr>
              <tr v-if="!selectionne.lignes.length">
                <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune ligne dans cet inventaire.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- ===================== MODAL NOUVEL INVENTAIRE ===================== -->
    <BaseModal v-model="showCreate" title="Nouvel inventaire" width="560px">
      <div v-if="creationErreur" class="alert alert-rouge" style="margin-bottom:14px;">
        <AppIcon name="alert-triangle" :size="16" /> {{ creationErreur }}
      </div>
      <div class="form-group">
        <label for="inv-nouveau-libelle">Libellé (facultatif)</label>
        <input
          id="inv-nouveau-libelle"
          type="text"
          v-model="formCreation.libelle"
          maxlength="120"
          placeholder="Ex. : Inventaire mensuel — décembre"
          @keyup.enter="creerInventaire"
        >
      </div>
      <div class="form-group" style="margin-top:12px;">
        <label for="inv-nouvelle-categorie">Produits à compter</label>
        <select id="inv-nouvelle-categorie" v-model="formCreation.categorie">
          <option value="">Tous les produits actifs</option>
          <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>
      <div class="form-group" style="margin-top:12px;">
        <label for="inv-nouveau-notes">Notes / consignes (facultatif)</label>
        <textarea
          id="inv-nouveau-notes"
          v-model="formCreation.notes"
          maxlength="1000"
          placeholder="Consignes pour l'équipe de comptage…"
        ></textarea>
      </div>
      <div class="alert alert-bleu" style="margin-top:14px;">
        <AppIcon name="info" :size="16" />
        <span>
          Le stock théorique de chaque produit est figé à l'ouverture. Le comptage seul ne modifie pas le stock :
          les ajustements sont appliqués à la validation.
        </span>
      </div>
      <template #footer>
        <button type="button" class="btn btn-ghost" :disabled="creationEnCours" @click="showCreate = false">Annuler</button>
        <button type="button" class="btn btn-nouveau" :disabled="creationEnCours" @click="creerInventaire">
          <AppIcon :name="creationEnCours ? 'clock' : 'save'" :size="15" />
          {{ creationEnCours ? 'Ouverture…' : "Ouvrir l'inventaire" }}
        </button>
      </template>
    </BaseModal>

    <!-- ===================== MODAL MODIFIER LIBELLÉ / NOTES ===================== -->
    <BaseModal v-model="showEdit" title="Modifier l'inventaire" width="520px">
      <div v-if="editionErreur" class="alert alert-rouge" style="margin-bottom:14px;">
        <AppIcon name="alert-triangle" :size="16" /> {{ editionErreur }}
      </div>
      <div class="form-group">
        <label for="inv-edit-libelle">Libellé</label>
        <input id="inv-edit-libelle" type="text" v-model="formEdition.libelle" maxlength="120" placeholder="Libellé de l'inventaire">
      </div>
      <div class="form-group" style="margin-top:12px;">
        <label for="inv-edit-notes">Notes / consignes</label>
        <textarea id="inv-edit-notes" v-model="formEdition.notes" maxlength="1000" placeholder="Notes internes…"></textarea>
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
import { useConfirm } from '../../composables/useConfirm';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';
import { nomUtilisateur } from '../../utils/mouvements';
import { formatMontant, imprimerDocument } from '../../utils/documents';
import {
  libelleStatutInventaire,
  classeStatutInventaire,
  estInventaireModifiable,
  estLigneComptee,
  calculerEcart,
  formaterEcart,
  valoriserEcart,
  formaterMontantSigne,
  calculerResumeInventaire,
  libellePortee,
  titreFicheComptage,
  titrePvInventaire,
  construireFicheComptage,
  construirePvInventaire,
} from '../../utils/inventaires';

const auth = useAuthStore();
const { toast } = useToast();
const { confirm } = useConfirm();
const role = computed(() => auth.user?.role);
const peutGerer = computed(() => can(role.value, 'inventaires.gerer'));

const perPage = 20;
const inventaires = ref([]);
const page = ref(1);
const total = ref(0);
const loading = ref(true);
const erreur = ref('');
const filtres = ref({ search: '', statut: '' });

const produits = ref([]);
const entreprise = ref({});

const selectionne = ref(null);
const ligneEnCours = ref(null);
const actionEnCours = ref(false);

const showCreate = ref(false);
const creationEnCours = ref(false);
const creationErreur = ref('');
const formCreation = ref({ libelle: '', categorie: '', notes: '' });

const showEdit = ref(false);
const editionEnCours = ref(false);
const editionErreur = ref('');
const formEdition = ref({ libelle: '', notes: '' });

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / perPage)));
const filtresActifs = computed(() =>
  ['search', 'statut'].some((cle) => String(filtres.value[cle] || '').trim() !== ''),
);
const categories = computed(() =>
  [...new Set(produits.value.map((p) => p.categorie).filter(Boolean))].sort((a, b) =>
    String(a).localeCompare(String(b), 'fr'),
  ),
);
const editable = computed(() => peutGerer.value && estInventaireModifiable(selectionne.value));
const supprimable = computed(
  () => peutGerer.value && Boolean(selectionne.value) && selectionne.value.statut !== 'VALIDE',
);
const resume = computed(() => calculerResumeInventaire(selectionne.value?.lignes || []));

let rechercheTimer = null;
let requeteId = 0;

function messageErreur(err, defaut) {
  const message = err?.response?.data?.message;
  if (Array.isArray(message)) return message.join(' ');
  return message || defaut;
}

function couleurEcart(valeur) {
  const n = Number(valeur) || 0;
  if (n > 0) return 'var(--vert)';
  if (n < 0) return 'var(--rouge)';
  return 'var(--texte-sec)';
}

function formatDateHeure(valeur) {
  if (!valeur) return '—';
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ecartDe(ligne) {
  if (!estLigneComptee(ligne)) return null;
  if (ligne.ecart !== null && ligne.ecart !== undefined) return Number(ligne.ecart);
  return calculerEcart(ligne.stockCompte, ligne.stockTheorique);
}

function normaliserDetail(detail) {
  return {
    ...detail,
    lignes: (detail?.lignes || []).map((ligne) => ({
      ...ligne,
      saisie: estLigneComptee(ligne) ? String(ligne.stockCompte) : '',
    })),
  };
}

async function chargerEntreprise() {
  try {
    const { data } = await api.get('/parametres');
    entreprise.value = data || {};
  } catch {
    /* paramètres optionnels pour l'en-tête des documents */
  }
}

async function chargerProduits() {
  try {
    const { data } = await api.get('/produits', { params: { limit: 1000, sort: 'nom', order: 'asc' } });
    produits.value = data.data || [];
  } catch {
    produits.value = [];
  }
}

async function chargerListe() {
  const id = ++requeteId;
  loading.value = true;
  erreur.value = '';
  try {
    const params = { page: page.value, limit: perPage };
    if (filtres.value.statut) params.statut = filtres.value.statut;
    const terme = String(filtres.value.search || '').trim();
    if (terme) params.search = terme;
    const { data } = await api.get('/inventaires', { params });
    if (id !== requeteId) return;
    inventaires.value = data.data || [];
    total.value = data.meta?.total || 0;
  } catch (err) {
    if (id !== requeteId) return;
    inventaires.value = [];
    total.value = 0;
    erreur.value = messageErreur(err, 'Impossible de charger les inventaires.');
  } finally {
    if (id === requeteId) loading.value = false;
  }
}

function rechargerDepuisPage1() {
  if (page.value !== 1) page.value = 1;
  else chargerListe();
}

function reinitialiserFiltres() {
  filtres.value = { search: '', statut: '' };
}

watch(
  () => filtres.value.statut,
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
  chargerProduits();
  chargerListe();
});

onBeforeUnmount(() => {
  clearTimeout(rechercheTimer);
  requeteId += 1;
});

// ---------- Création ----------
function ouvrirCreation() {
  creationErreur.value = '';
  formCreation.value = { libelle: '', categorie: '', notes: '' };
  showCreate.value = true;
}

async function creerInventaire() {
  if (creationEnCours.value) return;
  creationErreur.value = '';
  creationEnCours.value = true;
  try {
    const { data } = await api.post('/inventaires', {
      libelle: String(formCreation.value.libelle || '').trim(),
      categorie: String(formCreation.value.categorie || '').trim(),
      notes: String(formCreation.value.notes || '').trim(),
    });
    showCreate.value = false;
    toast({
      type: 'success',
      message: `Inventaire ${data.num} ouvert avec ${data.lignes?.length || 0} produit(s).`,
    });
    selectionne.value = normaliserDetail(data);
  } catch (err) {
    creationErreur.value = messageErreur(err, "Impossible de créer l'inventaire.");
  } finally {
    creationEnCours.value = false;
  }
}

// ---------- Consultation / édition ----------
async function ouvrirDetail(id) {
  try {
    const { data } = await api.get(`/inventaires/${id}`);
    selectionne.value = normaliserDetail(data);
  } catch (err) {
    toast({ type: 'danger', message: messageErreur(err, "Impossible de charger l'inventaire.") });
  }
}

function retourListe() {
  selectionne.value = null;
  ligneEnCours.value = null;
  chargerListe();
}

function ouvrirEdition() {
  if (!selectionne.value) return;
  editionErreur.value = '';
  formEdition.value = {
    libelle: selectionne.value.libelle || '',
    notes: selectionne.value.notes || '',
  };
  showEdit.value = true;
}

async function enregistrerEdition() {
  if (editionEnCours.value || !selectionne.value) return;
  editionErreur.value = '';
  editionEnCours.value = true;
  try {
    const { data } = await api.patch(`/inventaires/${selectionne.value.id}`, {
      libelle: String(formEdition.value.libelle || '').trim(),
      notes: String(formEdition.value.notes || '').trim(),
    });
    selectionne.value = normaliserDetail(data);
    showEdit.value = false;
    toast({ type: 'success', message: 'Inventaire mis à jour.' });
  } catch (err) {
    editionErreur.value = messageErreur(err, "Impossible de modifier l'inventaire.");
  } finally {
    editionEnCours.value = false;
  }
}

// ---------- Comptage d'une ligne ----------
async function enregistrerLigne(ligne) {
  const inv = selectionne.value;
  if (!inv || !editable.value || ligneEnCours.value) return;
  const precedent = estLigneComptee(ligne) ? Number(ligne.stockCompte) : null;
  const affichagePrecedent = precedent === null ? '' : String(precedent);
  const brut = String(ligne.saisie ?? '').trim();
  let stockCompte = null;
  if (brut !== '') {
    if (!/^\d+$/.test(brut) || Number(brut) > 1000000) {
      toast({ type: 'warning', message: 'La quantité comptée doit être un entier positif (0 inclus).' });
      ligne.saisie = affichagePrecedent;
      return;
    }
    stockCompte = Number(brut);
  }
  if (stockCompte === precedent) {
    ligne.saisie = stockCompte === null ? '' : String(stockCompte);
    return;
  }
  ligneEnCours.value = ligne.id;
  try {
    const { data } = await api.patch(`/inventaires/${inv.id}/lignes/${ligne.id}`, { stockCompte });
    Object.assign(ligne, data, {
      saisie: data.stockCompte === null ? '' : String(data.stockCompte),
    });
  } catch (err) {
    ligne.saisie = affichagePrecedent;
    toast({
      type: 'danger',
      message: messageErreur(err, "Impossible d'enregistrer la quantité comptée."),
    });
  } finally {
    if (ligneEnCours.value === ligne.id) ligneEnCours.value = null;
  }
}

// ---------- Validation / annulation / suppression ----------
async function validerInventaire() {
  const inv = selectionne.value;
  if (!inv || actionEnCours.value) return;
  const r = resume.value;
  if (r.nbComptes === 0) {
    toast({ type: 'warning', message: "Saisissez au moins une quantité comptée avant de valider l'inventaire." });
    return;
  }
  const ok = await confirm({
    title: "Valider l'inventaire",
    message:
      `Valider ${inv.num} ? ${r.nbComptes} ligne(s) comptée(s), dont ${r.nbEcarts} avec écart : ` +
      `le stock sera ajusté aux quantités comptées et chaque ajustement sera tracé dans les mouvements de stock.` +
      (r.nbNonComptes > 0 ? ` Les ${r.nbNonComptes} ligne(s) non comptée(s) resteront inchangée(s).` : ''),
  });
  if (!ok) return;
  actionEnCours.value = true;
  try {
    const { data } = await api.post(`/inventaires/${inv.id}/valider`);
    const ajustements = data.ajustements ?? 0;
    selectionne.value = normaliserDetail(data);
    toast({
      type: 'success',
      message: `Inventaire validé : ${ajustements} ajustement(s) de stock enregistré(s).`,
    });
  } catch (err) {
    toast({ type: 'danger', message: messageErreur(err, 'Erreur lors de la validation.') });
  } finally {
    actionEnCours.value = false;
  }
}

async function annulerInventaire() {
  const inv = selectionne.value;
  if (!inv || actionEnCours.value) return;
  const ok = await confirm({
    title: "Annuler l'inventaire",
    message: `Annuler ${inv.num} ? Aucun stock ne sera ajusté. L'inventaire restera consultable avec le statut « Annulé ».`,
    danger: true,
  });
  if (!ok) return;
  actionEnCours.value = true;
  try {
    const { data } = await api.post(`/inventaires/${inv.id}/annuler`);
    selectionne.value = normaliserDetail(data);
    toast({ type: 'success', message: 'Inventaire annulé : aucun stock ajusté.' });
  } catch (err) {
    toast({ type: 'danger', message: messageErreur(err, "Erreur lors de l'annulation.") });
  } finally {
    actionEnCours.value = false;
  }
}

async function supprimerInventaire() {
  const inv = selectionne.value;
  if (!inv || actionEnCours.value) return;
  const ok = await confirm({
    title: "Supprimer l'inventaire",
    message: `Supprimer définitivement ${inv.num} et toutes ses lignes ? Cette action est irréversible.`,
    danger: true,
  });
  if (!ok) return;
  actionEnCours.value = true;
  try {
    await api.delete(`/inventaires/${inv.id}`);
    toast({ type: 'success', message: `Inventaire ${inv.num} supprimé.` });
    actionEnCours.value = false;
    retourListe();
  } catch (err) {
    toast({ type: 'danger', message: messageErreur(err, 'Erreur lors de la suppression.') });
    actionEnCours.value = false;
  }
}

// ---------- Impression (ouverture synchrone avec le clic) ----------
function imprimerFiche() {
  const inv = selectionne.value;
  if (!inv) return;
  try {
    imprimerDocument(construireFicheComptage(inv, entreprise.value), titreFicheComptage(inv));
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: 'Impossible de préparer la fiche de comptage.' });
  }
}

function imprimerPv() {
  const inv = selectionne.value;
  if (!inv) return;
  try {
    imprimerDocument(construirePvInventaire(inv, entreprise.value), titrePvInventaire(inv));
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: "Impossible de préparer le PV d'inventaire." });
  }
}
</script>

<style scoped>
.inv-filtres {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
  align-items: end;
}

.inv-filtres .form-group {
  margin-bottom: 0;
}

.inv-actions {
  flex-wrap: wrap;
  justify-content: flex-end;
}

.inv-input-comptage {
  width: 100px;
  text-align: right;
  padding: 6px 8px;
  font-weight: 700;
}
</style>
