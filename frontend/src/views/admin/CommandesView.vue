<template>
  <div>
    <div class="toolbar">
      <input class="search-bar" placeholder="Rechercher une commande..." v-model="search" @input="filterCommandes">
      <div class="row">
        <button class="btn btn-ghost" @click="exporterCommandes" :disabled="loading"><AppIcon name="download" :size="15" /> Exporter</button>
        <button class="btn btn-ghost" @click="loadCommandes" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
      </div>
    </div>
    <div class="panel">
      <TableSkeleton v-if="loading" :rows="6" :cols="6" label="Chargement des commandes…" />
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
          <tr v-for="c in pagedCommandes" :key="c.id">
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
              <button class="btn btn-info btn-sm" @click="changeStatut(c.id, 'VALIDEE')" title="Valider"><AppIcon name="check-circle" :size="15" /> Valider</button>
              <button class="btn btn-view btn-sm" @click="changeStatut(c.id, 'LIVREE')" title="Livrer"><AppIcon name="truck" :size="15" /> Livrer</button>
              <button class="btn btn-delete btn-sm" @click="changeStatut(c.id, 'ANNULEE')" title="Annuler"><AppIcon name="x-circle" :size="15" /> Annuler</button>
            </td>
          </tr>
          <tr v-if="!filteredCommandes.length">
            <td colspan="8">
              <BaseEmptyState
                compact
                :icon="search ? 'search' : 'clipboard'"
                :title="search ? 'Aucune commande trouvée' : 'Aucune commande enregistrée'"
                :text="search ? 'Aucun résultat pour « ' + search + ' ». Essayez un numéro ou un nom de client.' : 'Les commandes créées par votre équipe ou vos clients apparaîtront ici.'"
              >
                <button v-if="search" type="button" class="btn btn-ghost btn-sm" @click="search = ''">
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
        <BasePagination v-if="totalCommandes > 0" :page="page" :total="totalCommandes" :totalPages="totalPages" @update:page="page = $event" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import api from '../../services/api';
import BasePagination from '../../components/common/BasePagination.vue';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';
import { useTableSort } from '../../composables/useTableSort';
import { exporterLignesCSV } from '../../utils/exports';
import { useToast } from '../../composables/useToast';

const commandes = ref([]);
const loading = ref(true);
const { toast } = useToast();
const search = ref('');
const page = ref(1);
const perPage = ref(10);

const filteredCommandes = computed(() => {
  if (!search.value) return commandes.value;
  const q = search.value.toLowerCase();
  return commandes.value.filter(c => (c.num || '').toLowerCase().includes(q) || (c.clientNom || '').toLowerCase().includes(q));
});

const columnKeyMap = {
  num: (c) => c.num,
  date: (c) => c.date,
  clientNom: (c) => c.clientNom,
  total: (c) => c.total,
  paiementStatut: (c) => c.paiementStatut,
  statut: (c) => c.statut,
};
const { sortKey, sortDir, toggleSort, sorted: sortedCommandes } = useTableSort(filteredCommandes, columnKeyMap);

const pagedCommandes = computed(() => sortedCommandes.value.slice((page.value - 1) * perPage.value, page.value * perPage.value));
const totalCommandes = computed(() => sortedCommandes.value.length);
const totalPages = computed(() => Math.max(1, Math.ceil(totalCommandes.value / perPage.value)));

watch(() => search.value, () => { page.value = 1; });

async function exporterCommandes() {
  exporterLignesCSV('commandes', sortedCommandes.value, ['id', 'num', 'date', 'clientNom', 'total', 'paiementStatut', 'statut']);
}

onMounted(loadCommandes);

async function loadCommandes() {
  loading.value = true;
  try {
    const { data } = await api.get('/commandes?limit=100');
    commandes.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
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
