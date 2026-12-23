<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher par numéro ou statut..." v-model="search">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterCommandes" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button class="btn btn-nouveau" @click="$router.push('/commandes/nouvelle')"><AppIcon name="plus" :size="15" /> Nouvelle commande</button>
      </div>
    </div>
    <div class="panel">
      <TableSkeleton v-if="loading && !commandes.length" :rows="5" :cols="6" label="Chargement de vos commandes…" />
      <table v-else v-mobile-cards="['Montant', 'Statut', 'Paiement']">
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'num' }" @click="toggleSort('num')">N° <AppIcon v-if="sortKey === 'num'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'total' }" @click="toggleSort('total')">Montant <AppIcon v-if="sortKey === 'total'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'statut' }" @click="toggleSort('statut')">Statut <AppIcon v-if="sortKey === 'statut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'paiementStatut' }" @click="toggleSort('paiementStatut')">Paiement <AppIcon v-if="sortKey === 'paiementStatut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in pagedCommandes" :key="c.id">
            <td><strong>{{ c.num }}</strong></td>
            <td>{{ formatDate(c.date) }}</td>
            <td>{{ formatMoney(c.total) }} FCFA</td>
            <td><span class="badge" :class="statutBadge(c.statut)">{{ statutLabel(c.statut) }}</span></td>
            <td><span class="badge" :class="paiementBadge(c.paiementStatut)">{{ paiementLabel(c.paiementStatut) }}</span></td>
            <td>
              <button type="button" class="btn btn-info btn-sm" @click="ouvrirDetail(c)" :aria-label="`Voir le détail de la commande ${c.num}`">
                <AppIcon name="receipt" :size="14" /> Détails
              </button>
            </td>
          </tr>
          <tr v-if="!sortedCommandes.length">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">
              {{ search ? 'Aucune commande ne correspond à votre recherche.' : 'Aucune commande pour le moment. Cliquez sur « Nouvelle commande » pour commencer.' }}
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!loading" class="panel-foot">
        <BasePagination v-if="totalCommandes > 0" :page="page" :total="totalCommandes" :totalPages="totalPages" @update:page="page = $event" />
      </div>
    </div>

    <CommandeDetail
      :open="detailOpen"
      :commande="detail"
      :loading="detailLoading"
      @close="fermerDetail"
    >
      <template #actions="{ commande }">
        <template v-if="commande">
          <button
            v-if="commande.statut === 'EN_ATTENTE_VALIDATION'"
            type="button"
            class="btn btn-danger"
            :disabled="actionEnCours"
            @click="annulerCommande(commande)"
          >
            <AppIcon name="x-circle" :size="15" /> Annuler la commande
          </button>
          <button type="button" class="btn btn-ghost" :disabled="actionEnCours" @click="imprimerRecu(commande)">
            <AppIcon name="receipt" :size="15" /> Imprimer le reçu
          </button>
          <button type="button" class="btn btn-primary" :disabled="actionEnCours" @click="commanderALaNouvelle(commande)">
            <AppIcon name="refresh" :size="15" /> Commander à nouveau
          </button>
        </template>
      </template>
    </CommandeDetail>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useAuthStore } from '../../stores/auth';
import { useRouter } from 'vue-router';
import api from '../../services/api';
import BasePagination from '../../components/common/BasePagination.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';
import CommandeDetail from '../../components/commandes/CommandeDetail.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';
import { useClientCart } from '../../composables/useClientCart';
import { imprimerDocument } from '../../utils/documents';
import { construireRecuCommande } from '../../utils/recu';

const auth = useAuthStore();
const router = useRouter();
const { toast } = useToast();
const { confirm } = useConfirm();
const { addToCart, openCart } = useClientCart();

const commandes = ref([]);
const loading = ref(true);
const search = ref('');
const page = ref(1);
const perPage = ref(10);

const detailOpen = ref(false);
const detail = ref(null);
const detailLoading = ref(false);
const actionEnCours = ref(false);

const filteredCommandes = computed(() => {
  if (!search.value) return commandes.value;
  const q = search.value.toLowerCase().trim();
  return commandes.value.filter(c =>
    (c.num || '').toLowerCase().includes(q) ||
    (c.clientNom || '').toLowerCase().includes(q) ||
    statutLabel(c.statut).toLowerCase().includes(q),
  );
});

const commandesColumns = {
  num: (c) => c.num,
  date: (c) => c.date,
  total: (c) => c.total,
  statut: (c) => c.statut,
  paiementStatut: (c) => c.paiementStatut,
};
const { sortKey, sortDir, toggleSort, sorted: sortedCommandes } = useTableSort(filteredCommandes, commandesColumns);

const pagedCommandes = computed(() => sortedCommandes.value.slice((page.value - 1) * perPage.value, page.value * perPage.value));
const totalCommandes = computed(() => sortedCommandes.value.length);
const totalPages = computed(() => Math.max(1, Math.ceil(totalCommandes.value / perPage.value)));

watch(() => search.value, () => { page.value = 1; });

async function loadCommandes() {
  loading.value = true;
  try {
    const clientId = auth.user?.clientId;
    if (clientId) {
      const { data } = await api.get(`/commandes?clientId=${encodeURIComponent(clientId)}&limit=200`);
      commandes.value = data.data || [];
    }
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: err.response?.data?.message || 'Impossible de charger vos commandes.' });
  } finally {
    loading.value = false;
  }
}

async function exporterCommandes() {
  exporterLignesCSV('client-commandes', sortedCommandes.value, ['id', 'num', 'date', 'total', 'statut', 'paiementStatut']);
}

async function ouvrirDetail(commande) {
  detailOpen.value = true;
  detail.value = null;
  detailLoading.value = true;
  try {
    const { data } = await api.get(`/commandes/${commande.id}`);
    detail.value = data;
  } catch (err) {
    console.error(err);
    detailOpen.value = false;
    toast({ type: 'danger', message: err.response?.data?.message || 'Impossible de charger le détail de cette commande.' });
  } finally {
    detailLoading.value = false;
  }
}

function fermerDetail() {
  if (actionEnCours.value) return;
  detailOpen.value = false;
}

async function annulerCommande(commande) {
  if (actionEnCours.value) return;
  const ok = await confirm({
    title: 'Annuler la commande',
    message: `Voulez-vous vraiment annuler la commande ${commande.num} ? Le stock réservé sera libéré.`,
    danger: true,
  });
  if (!ok) return;
  actionEnCours.value = true;
  try {
    const { data } = await api.patch(`/commandes/${commande.id}/annuler`);
    detail.value = data;
    toast({ type: 'success', message: `Commande ${commande.num} annulée.` });
    await loadCommandes();
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: err.response?.data?.message || 'Impossible d’annuler cette commande.' });
  } finally {
    actionEnCours.value = false;
  }
}

function imprimerRecu(commande) {
  if (!commande) return;
  imprimerDocument(construireRecuCommande(commande), `Reçu ${commande.num || 'commande'}`);
}

function commanderALaNouvelle(commande) {
  if (!commande || actionEnCours.value) return;
  const lignes = Array.isArray(commande.lignes) ? commande.lignes : [];
  if (!lignes.length) {
    toast({ type: 'warning', message: 'Cette commande ne contient aucun produit à ajouter au panier.' });
    return;
  }
  let ajoutes = 0;
  const indisponibles = [];
  for (const ligne of lignes) {
    const produit = ligne.produit;
    if (!produit || produit.actif === false) {
      indisponibles.push(ligne.produitNom || 'Produit');
      continue;
    }
    const res = addToCart(produit, Number(ligne.qte) || 1);
    if (res.ok) ajoutes++;
    else indisponibles.push(ligne.produitNom || produit.nom || 'Produit');
  }
  if (!ajoutes) {
    toast({
      type: 'warning',
      message: 'Aucun produit de cette commande n’est disponible en stock pour le moment.',
    });
    return;
  }
  if (indisponibles.length) {
    toast({
      type: 'warning',
      message: `${indisponibles.length} produit(s) indisponible(s) ou en quantité limitée : ${indisponibles.slice(0, 3).join(', ')}${indisponibles.length > 3 ? '…' : ''}.`,
    });
  }
  detailOpen.value = false;
  toast({ type: 'success', message: 'Produits ajoutés au panier. Vérifiez les quantités avant de valider.' });
  openCart();
  router.push('/commandes/nouvelle');
}

onMounted(loadCommandes);

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR');
}
function statutBadge(s) {
  const map = { 'BROUILLON': 'badge-gris', 'EN_ATTENTE_VALIDATION': 'badge-or', 'VALIDEE': 'badge-bleu', 'EN_PREPARATION': 'badge-or', 'PRETE': 'badge-bleu', 'EXPEDIEE': 'badge-bleu', 'LIVREE': 'badge-vert', 'ANNULEE': 'badge-rouge' };
  return map[s] || 'badge-gris';
}
function statutLabel(s) {
  const map = {
    'BROUILLON': 'Brouillon',
    'EN_ATTENTE_VALIDATION': 'En attente de validation',
    'VALIDEE': 'Validée',
    'EN_PREPARATION': 'En préparation',
    'PRETE': 'Prête',
    'EXPEDIEE': 'Expédiée',
    'LIVREE': 'Livrée',
    'ANNULEE': 'Annulée',
  };
  return map[s] || s || '—';
}
function paiementBadge(p) {
  const map = { 'NON_PAYE': 'badge-rouge', 'PARTIEL': 'badge-or', 'PARTIELLEMENT_PAYE': 'badge-or', 'PAYE': 'badge-vert', 'PAYE_COMPTANT': 'badge-vert' };
  return map[p] || 'badge-gris';
}
function paiementLabel(p) {
  const map = { 'NON_PAYE': 'Non payé', 'PARTIEL': 'Partiellement payé', 'PARTIELLEMENT_PAYE': 'Partiellement payé', 'PAYE': 'Payé', 'PAYE_COMPTANT': 'Payé comptant' };
  return map[p] || p || '—';
}
</script>
