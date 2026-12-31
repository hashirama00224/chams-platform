<template>
  <div>
    <div class="toolbar">
      <input
        v-model="search"
        class="search-bar"
        placeholder="Rechercher (commande, client, référence)..."
        aria-label="Rechercher un encaissement"
      >
      <div class="row">
        <select
          v-model="filtreMode"
          class="search-bar enc-filtre"
          aria-label="Filtrer par mode de paiement"
        >
          <option value="">Tous les modes</option>
          <option v-for="m in MODES_PAIEMENT" :key="m.value" :value="m.value">{{ m.label }}</option>
        </select>
        <input
          v-model="dateDebut"
          type="date"
          class="search-bar enc-date"
          aria-label="Date de début"
          title="Du"
        >
        <input
          v-model="dateFin"
          type="date"
          class="search-bar enc-date"
          aria-label="Date de fin"
          title="Au"
        >
        <button
          class="btn btn-ghost"
          type="button"
          :disabled="loading || !lignesExport.length"
          @click="exporter"
        >
          <AppIcon name="download" :size="15" /> Exporter
        </button>
        <button class="btn btn-ghost" type="button" :disabled="loading" @click="charger">
          <AppIcon name="refresh" :size="15" /> Actualiser
        </button>
      </div>
    </div>

    <div class="kpi-grid enc-kpis">
      <div class="kpi vert">
        <div class="kpi-label">Encaissements</div>
        <div class="kpi-val">{{ formatMoney(total) }}</div>
        <div class="kpi-sub">{{ filtresActifs ? 'Correspondant aux filtres' : 'Total enregistré' }}</div>
        <div class="kpi-icon"><AppIcon name="receipt" :size="30" /></div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Montant encaissé</div>
        <div class="kpi-val">{{ formatMoney(totalMontant) }} FCFA</div>
        <div class="kpi-sub">{{ filtresActifs ? 'Selon les filtres actifs' : 'Tous les paiements' }}</div>
        <div class="kpi-icon"><AppIcon name="wallet" :size="30" /></div>
      </div>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="charger">Réessayer</button>
    </div>

    <div class="panel">
      <TableSkeleton v-if="loading" :rows="6" :cols="8" label="Chargement des encaissements…" />
      <table v-else id="tbl-encaissements" v-mobile-cards="['Commande', 'Client', 'Montant', 'Mode']">
        <thead>
          <tr>
            <th>Date</th>
            <th>Commande</th>
            <th>Client</th>
            <th>Montant</th>
            <th>Mode</th>
            <th>Référence</th>
            <th>Encaissé par</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in paiements" :key="p.id">
            <td>{{ formatDateHeure(p.date || p.createdAt) }}</td>
            <td>
              <strong>{{ p.commande?.num || '—' }}</strong>
              <small v-if="p.commande" class="enc-sub">Sur {{ formatMoney(p.commande.total) }} FCFA</small>
            </td>
            <td>{{ p.commande?.clientNom || '—' }}</td>
            <td><strong>{{ formatMoney(p.montant) }} FCFA</strong></td>
            <td><span class="badge badge-bleu">{{ modePaiementLabel(p.mode) }}</span></td>
            <td>{{ p.reference || '—' }}</td>
            <td>{{ p.encaissePar || '—' }}</td>
            <td class="gap-8">
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                title="Imprimer le reçu de ce paiement"
                @click="imprimerRecu(p)"
              >
                <AppIcon name="printer" :size="14" /> Reçu
              </button>
              <button
                v-if="peutAnnuler"
                type="button"
                class="btn btn-delete btn-sm"
                :disabled="annulationId === p.id"
                title="Annuler ce paiement"
                @click="annuler(p)"
              >
                <AppIcon name="x-circle" :size="14" /> Annuler
              </button>
            </td>
          </tr>
          <tr v-if="!paiements.length">
            <td colspan="8">
              <BaseEmptyState
                compact
                :icon="filtresActifs ? 'search' : 'receipt'"
                :title="filtresActifs ? 'Aucun encaissement trouvé' : 'Aucun encaissement enregistré'"
                :text="texteVide"
              >
                <button
                  v-if="filtresActifs"
                  type="button"
                  class="btn btn-ghost btn-sm"
                  @click="reinitialiserFiltres"
                >
                  <AppIcon name="x" :size="14" /> Réinitialiser les filtres
                </button>
                <button v-else type="button" class="btn btn-ghost btn-sm" @click="charger">
                  <AppIcon name="refresh" :size="14" /> Actualiser
                </button>
              </BaseEmptyState>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!loading" class="panel-foot">
        <BasePagination
          v-if="total > 0"
          :page="page"
          :total="total"
          :totalPages="totalPages"
          :perPage="perPage"
          @update:page="page = $event"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, onBeforeUnmount } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import BasePagination from '../../components/common/BasePagination.vue';
import TableSkeleton from '../../components/common/TableSkeleton.vue';
import { MODES_PAIEMENT, modePaiementLabel } from '../../utils/paiement';
import { exporterLignesCSV } from '../../utils/exports';
import { imprimerDocument } from '../../utils/documents';
import { construireRecuPaiement } from '../../utils/recu';
import { useToast } from '../../composables/useToast';
import { useConfirm } from '../../composables/useConfirm';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutAnnuler = computed(() => can(role.value, 'paiements.annuler'));
const { toast } = useToast();
const { confirm } = useConfirm();

const paiements = ref([]);
const loading = ref(true);
const erreur = ref('');
const search = ref('');
const filtreMode = ref('');
const dateDebut = ref('');
const dateFin = ref('');
const page = ref(1);
const perPage = 15;
const total = ref(0);
const totalMontant = ref(0);
const annulationId = ref(null);

let filtreTimer = null;
let requeteId = 0;

const filtresActifs = computed(
  () => search.value.trim().length > 0 || !!filtreMode.value || !!dateDebut.value || !!dateFin.value,
);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / perPage)));
const texteVide = computed(() => {
  if (search.value.trim()) {
    return `Aucun encaissement pour « ${search.value.trim()} ». Essayez un numéro de commande, un client ou une référence.`;
  }
  if (filtreMode.value || dateDebut.value || dateFin.value) {
    return 'Aucun encaissement ne correspond à ces filtres.';
  }
  return 'Les paiements enregistrés sur les commandes apparaîtront ici.';
});
const lignesExport = computed(() =>
  paiements.value.map((p) => ({
    id: p.id,
    date: p.date || p.createdAt || '',
    commande: p.commande?.num || '',
    client: p.commande?.clientNom || '',
    montant: p.montant,
    mode: modePaiementLabel(p.mode),
    reference: p.reference || '',
    encaissePar: p.encaissePar || '',
  })),
);

function rechargerDepuisPage1() {
  if (page.value !== 1) page.value = 1;
  else charger();
}

watch(
  [search, filtreMode, dateDebut, dateFin],
  () => {
    clearTimeout(filtreTimer);
    filtreTimer = setTimeout(rechargerDepuisPage1, 280);
  },
);

watch(page, () => charger());

onBeforeUnmount(() => {
  clearTimeout(filtreTimer);
  requeteId += 1;
});

function reinitialiserFiltres() {
  clearTimeout(filtreTimer);
  search.value = '';
  filtreMode.value = '';
  dateDebut.value = '';
  dateFin.value = '';
  if (page.value !== 1) page.value = 1;
  else charger();
}

async function charger() {
  const id = ++requeteId;
  loading.value = true;
  erreur.value = '';
  try {
    const params = { page: page.value, limit: perPage };
    const terme = search.value.trim();
    if (terme) params.search = terme;
    if (filtreMode.value) params.mode = filtreMode.value;
    if (dateDebut.value) params.from = dateDebut.value;
    if (dateFin.value) params.to = dateFin.value;
    const { data } = await api.get('/paiements', { params });
    if (id !== requeteId) return;
    paiements.value = data.data || [];
    total.value = data.meta?.total || 0;
    totalMontant.value = data.meta?.totalMontant || 0;
  } catch (err) {
    if (id !== requeteId) return;
    paiements.value = [];
    total.value = 0;
    totalMontant.value = 0;
    erreur.value =
      err.response?.data?.message ||
      'Impossible de charger les encaissements. Vérifiez votre connexion et réessayez.';
    toast({ type: 'danger', message: erreur.value });
  } finally {
    if (id === requeteId) loading.value = false;
  }
}

function imprimerRecu(paiement) {
  if (!paiement) return;
  const html = construireRecuPaiement(paiement, paiement.commande || {});
  if (!html) return;
  imprimerDocument(html, `Reçu ${paiement.commande?.num || ''}`.trim());
}

async function annuler(paiement) {
  if (!paiement?.id || annulationId.value) return;
  const ok = await confirm({
    title: 'Annuler ce paiement ?',
    message:
      `Le paiement de ${formatMoney(paiement.montant)} FCFA (${modePaiementLabel(paiement.mode)}) ` +
      `sur la commande ${paiement.commande?.num || ''} sera annulé définitivement. ` +
      `Le montant payé de la commande sera recalculé et l'opération sera journalisée.`,
    danger: true,
  });
  if (!ok) return;

  annulationId.value = paiement.id;
  try {
    await api.delete(`/paiements/${paiement.id}`, {
      data: { motif: 'Annulation depuis le journal des encaissements' },
    });
    toast({
      type: 'success',
      message: `Paiement de ${formatMoney(paiement.montant)} FCFA annulé. La commande a été mise à jour.`,
    });
    await charger();
  } catch (err) {
    toast({
      type: 'danger',
      message: err.response?.data?.message || "Impossible d'annuler ce paiement. Réessayez.",
    });
  } finally {
    annulationId.value = null;
  }
}

function exporter() {
  exporterLignesCSV('encaissements', lignesExport.value, [
    'id',
    'date',
    'commande',
    'client',
    'montant',
    'mode',
    'reference',
    'encaissePar',
  ]);
}

onMounted(charger);

function formatMoney(n) {
  return Math.round(Number(n || 0)).toLocaleString('fr-FR');
}

function formatDateHeure(valeur) {
  if (!valeur) return '—';
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleDateString('fr-FR')} ${date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}
</script>

<style scoped>
.enc-filtre {
  width: auto;
  min-width: 165px;
}

.enc-date {
  width: auto;
  min-width: 145px;
}

.enc-kpis {
  margin-bottom: var(--sp-4, 16px);
}

.enc-sub {
  display: block;
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--c-text-muted, #94a3b8);
  white-space: nowrap;
}

@media (max-width: 720px) {
  .enc-filtre,
  .enc-date {
    width: 100%;
    min-width: 0;
  }
}
</style>
