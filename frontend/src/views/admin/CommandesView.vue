<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher une commande..." v-model="search" aria-label="Rechercher une commande">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterCommandes" :disabled="loading || !commandes.length"><AppIcon name="download" :size="15" /> Exporter</button>
        <button class="btn btn-ghost" @click="loadCommandes" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
      </div>
    </div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="loadCommandes">Réessayer</button>
    </div>
    <div class="panel">
      <TableSkeleton v-if="loading" :rows="6" :cols="8" label="Chargement des commandes…" />
      <table v-else id="tbl-cmds" v-mobile-cards="['Client', 'Montant', 'Statut']">
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'num' }" @click="toggleSort('num')">N° <AppIcon v-if="sortKey === 'num'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'date' }" @click="toggleSort('date')">Date <AppIcon v-if="sortKey === 'date'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'clientNom' }" @click="toggleSort('clientNom')">Client <AppIcon v-if="sortKey === 'clientNom'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Réception</th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'total' }" @click="toggleSort('total')">Montant <AppIcon v-if="sortKey === 'total'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'paiementStatut' }" @click="toggleSort('paiementStatut')">Paiement <AppIcon v-if="sortKey === 'paiementStatut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'statut' }" @click="toggleSort('statut')">Statut <AppIcon v-if="sortKey === 'statut'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in commandes" :key="c.id">
            <td><strong>{{ c.num }}</strong></td>
            <td>{{ formatDate(c.date) }}</td>
            <td>{{ c.clientNom }}</td>
            <td>
              <span class="cmd-mode" :class="{ 'is-livraison': c.modeLivraison === 'LIVRAISON' }">
                <AppIcon :name="c.modeLivraison === 'LIVRAISON' ? 'truck' : 'store'" :size="13" />
                {{ c.modeLivraison === 'LIVRAISON' ? 'Livraison à domicile' : 'Retrait en boutique' }}
              </span>
              <template v-if="c.modeLivraison === 'LIVRAISON'">
                <small v-if="c.adresseLivraison" class="cmd-delivery-line">{{ c.adresseLivraison }}</small>
                <small v-if="c.telephoneLivraison" class="cmd-delivery-line">
                  <AppIcon name="phone" :size="11" /> {{ c.telephoneLivraison }}
                </small>
              </template>
            </td>
            <td><strong>{{ formatMoney(c.total) }} FCFA</strong></td>
            <td><span class="badge" :class="paiementBadge(c.paiementStatut)">{{ c.paiementStatut }}</span></td>
            <td>
              <span class="badge" :class="statutBadge(c.statut)">{{ c.statut }}</span>
              <small
                v-if="c.statut === 'EN_ATTENTE_VALIDATION' && c.reservationExpireAt"
                class="cmd-reserv"
                :class="{ 'is-expired': estExpiree(c.reservationExpireAt) }"
              >
                <AppIcon name="clock" :size="11" />
                {{ estExpiree(c.reservationExpireAt) ? 'Réservation expirée' : `Réservé jusqu’au ${formatDateHeure(c.reservationExpireAt)}` }}
              </small>
            </td>
            <td class="gap-8">
              <template v-if="peutStatut">
                <button class="btn btn-info btn-sm" @click="changeStatut(c.id, 'VALIDEE')" title="Valider"><AppIcon name="check-circle" :size="15" /> Valider</button>
                <button class="btn btn-view btn-sm" @click="changeStatut(c.id, 'LIVREE')" title="Livrer"><AppIcon name="truck" :size="15" /> Livrer</button>
                <button class="btn btn-delete btn-sm" @click="changeStatut(c.id, 'ANNULEE')" title="Annuler"><AppIcon name="x-circle" :size="15" /> Annuler</button>
              </template>
              <span v-else style="font-size:12px;color:var(--texte-sec);">Lecture seule</span>
            </td>
          </tr>
          <tr v-if="!commandes.length">
            <td colspan="8">
              <BaseEmptyState
                compact
                :icon="rechercheActive ? 'search' : 'clipboard'"
                :title="rechercheActive ? 'Aucune commande trouvée' : 'Aucune commande enregistrée'"
                :text="rechercheActive ? 'Aucun résultat pour « ' + termeRecherche + ' ». Essayez un numéro ou un nom de client.' : 'Les commandes créées par votre équipe ou vos clients apparaîtront ici.'"
              >
                <button v-if="rechercheActive" type="button" class="btn btn-ghost btn-sm" @click="search = ''">
                  <AppIcon name="x" :size="14" /> Effacer la recherche
                </button>
                <button v-else type="button" class="btn btn-ghost btn-sm" @click="loadCommandes" :disabled="loading">
                  <AppIcon name="refresh" :size="14" /> Actualiser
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

<script setup>
import { ref, computed, onMounted, watch, onBeforeUnmount } from 'vue';
import api from '../../services/api';
import BasePagination from '../../components/common/BasePagination.vue';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutStatut = computed(() => can(role.value, 'commandes.statut'));

const commandes = ref([]);
const loading = ref(true);
const erreur = ref('');
const { toast } = useToast();
const search = ref('');
const page = ref(1);
const perPage = 10;
const total = ref(0);
const sortKey = ref('date');
const sortDir = ref('desc');

const termeRecherche = computed(() => search.value.trim());
const rechercheActive = computed(() => termeRecherche.value.length > 0);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / perPage)));

let searchTimer = null;
let requeteId = 0;

function rechargerDepuisPage1() {
  if (page.value !== 1) page.value = 1;
  else loadCommandes();
}

function toggleSort(col) {
  if (sortKey.value === col) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = col;
    sortDir.value = 'asc';
  }
  rechargerDepuisPage1();
}

watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => rechargerDepuisPage1(), 300);
});

watch(page, () => loadCommandes());

onBeforeUnmount(() => {
  clearTimeout(searchTimer);
  requeteId += 1;
});

function exporterCommandes() {
  exporterLignesCSV('commandes', commandes.value, ['id', 'num', 'date', 'clientNom', 'total', 'paiementStatut', 'statut']);
}

onMounted(loadCommandes);

async function loadCommandes() {
  const id = ++requeteId;
  loading.value = true;
  erreur.value = '';
  try {
    const params = { page: page.value, limit: perPage, sort: sortKey.value, order: sortDir.value };
    const q = termeRecherche.value;
    if (q) params.search = q;
    const { data } = await api.get('/commandes', { params });
    if (id !== requeteId) return;
    commandes.value = data.data || [];
    total.value = data.meta?.total || 0;
  } catch (err) {
    if (id !== requeteId) return;
    commandes.value = [];
    total.value = 0;
    erreur.value = err.response?.data?.message || 'Impossible de charger les commandes. Vérifiez votre connexion et réessayez.';
    toast({ type: 'danger', message: erreur.value });
  } finally {
    if (id === requeteId) loading.value = false;
  }
}

async function changeStatut(id, statut) {
  try {
    await api.patch(`/commandes/${id}/statut`, { statut });
    loadCommandes();
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR');
}
function formatDateHeure(d) {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleDateString('fr-FR')} à ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}
function estExpiree(d) {
  if (!d) return false;
  const date = new Date(d);
  return !Number.isNaN(date.getTime()) && date.getTime() <= Date.now();
}
function paiementBadge(s) {
  if (s === 'PAYE_COMPTANT' || s === 'PAYE') return 'badge-vert';
  if (s === 'PARTIELLEMENT_PAYE' || s === 'PARTIEL') return 'badge-or';
  return 'badge-rouge';
}
function statutBadge(s) {
  const map = { 'BROUILLON': 'badge-gris', 'EN_ATTENTE_VALIDATION': 'badge-or', 'VALIDEE': 'badge-bleu', 'EN_PREPARATION': 'badge-or', 'PRETE': 'badge-bleu', 'EXPEDIEE': 'badge-bleu', 'LIVREE': 'badge-vert', 'ANNULEE': 'badge-rouge' };
  return map[s] || 'badge-gris';
}
</script>

<style scoped>
.cmd-mode {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
}

.cmd-mode.is-livraison {
  color: var(--c-accent-2, #8ea2ff);
}

.cmd-delivery-line {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  margin-top: 2px;
  max-width: 240px;
  font-size: 11.5px;
  line-height: 1.35;
  color: var(--c-text-muted, #94a3b8);
}

.cmd-delivery-line :deep(.app-icon) {
  flex: none;
  margin-top: 1px;
}

.cmd-reserv {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.3;
  color: var(--c-text-muted, #94a3b8);
  white-space: nowrap;
}

.cmd-reserv.is-expired {
  color: var(--c-danger, #ef4444);
}
</style>
