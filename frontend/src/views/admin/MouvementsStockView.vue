<template>
  <div>
    <div class="toolbar">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="activity" :size="20" /> Mouvements de stock</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Toutes les entrées, sorties et ajustements, avec leur origine et leur auteur.
        </p>
      </div>
      <div class="gap-8">
        <button class="btn btn-ghost" @click="charger" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
        <button class="btn btn-ghost" @click="exporter" :disabled="loading || !mouvements.length"><AppIcon name="download" :size="15" /> Exporter</button>
      </div>
    </div>

    <div class="panel" style="margin-bottom:16px;">
      <div class="panel-body" style="padding:16px;">
        <div class="mvt-grid">
          <div class="form-group">
            <label for="mvt-produit">Produit</label>
            <select id="mvt-produit" v-model="filtres.produitId">
              <option value="">Tous les produits</option>
              <option v-for="p in produits" :key="p.id" :value="p.id">{{ p.nom }}</option>
            </select>
          </div>
          <div class="form-group">
            <label for="mvt-type">Type</label>
            <select id="mvt-type" v-model="filtres.type">
              <option value="">Tous les types</option>
              <option v-for="t in types" :key="t.value" :value="t.value">{{ t.label }}</option>
            </select>
          </div>
          <div class="form-group">
            <label for="mvt-debut">Du</label>
            <input id="mvt-debut" type="date" v-model="filtres.debut">
          </div>
          <div class="form-group">
            <label for="mvt-fin">Au</label>
            <input id="mvt-fin" type="date" v-model="filtres.fin">
          </div>
          <div class="form-group">
            <label for="mvt-recherche">Recherche</label>
            <input id="mvt-recherche" type="search" v-model="filtres.search" placeholder="Produit, motif, référence…">
          </div>
          <div class="form-group">
            <label>&nbsp;</label>
            <button type="button" class="btn btn-ghost" style="width:100%;" :disabled="!filtresActifs" @click="reinitialiser">
              <AppIcon name="x" :size="14" /> Réinitialiser
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="stat-row" style="margin-bottom:16px;">
      <div class="stat-item"><div class="val">{{ total }}</div><div class="lbl">Mouvements</div></div>
      <div class="stat-item"><div class="val" style="color:var(--vert);">{{ Math.abs(resume.ENTREE?.quantite || 0) }}</div><div class="lbl">Entrées ({{ resume.ENTREE?.nb || 0 }})</div></div>
      <div class="stat-item"><div class="val" style="color:var(--rouge);">{{ Math.abs(resume.SORTIE?.quantite || 0) }}</div><div class="lbl">Sorties ({{ resume.SORTIE?.nb || 0 }})</div></div>
      <div class="stat-item"><div class="val">{{ resume.AJUSTEMENT?.nb || 0 }}</div><div class="lbl">Ajustements</div></div>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;">
      <AppIcon name="alert-triangle" :size="16" /> {{ erreur }}
    </div>

    <div class="panel">
      <div class="panel-head">
        <h3><AppIcon name="clipboard" :size="16" /> Historique</h3>
        <span v-if="total" style="font-size:12px;color:var(--texte-sec);">{{ total }} mouvement(s)</span>
      </div>
      <div class="panel-body" style="padding:0;">
        <table v-mobile-cards="['Date', 'Quantité']">
          <thead>
            <tr>
              <th>Date</th>
              <th>Produit</th>
              <th>Type</th>
              <th class="text-right">Quantité</th>
              <th>Motif</th>
              <th>Référence</th>
              <th>Utilisateur</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in mouvements" :key="m.id">
              <td style="white-space:nowrap;">{{ formatDateHeure(m.createdAt) }}</td>
              <td>
                <strong>{{ m.produit?.nom || 'Produit supprimé' }}</strong>
                <div v-if="m.produit?.ref || m.produit?.codeBarres" style="font-size:11px;color:var(--texte-sec);">
                  {{ [m.produit?.ref, m.produit?.codeBarres].filter(Boolean).join(' · ') }}
                </div>
              </td>
              <td><span class="badge" :class="classeMouvement(m.type)">{{ libelleMouvement(m.type) }}</span></td>
              <td class="text-right" style="white-space:nowrap;">
                <strong :style="{ color: sensMouvement(m) < 0 ? 'var(--rouge)' : 'var(--vert)' }">{{ quantiteSignee(m) }}</strong>
                <small v-if="m.produit?.unite" style="color:var(--texte-sec);"> {{ m.produit.unite }}</small>
              </td>
              <td style="font-size:12.5px;max-width:240px;">{{ m.motif || '—' }}</td>
              <td style="font-size:11.5px;color:var(--texte-sec);word-break:break-all;">{{ m.reference || '—' }}</td>
              <td style="font-size:12.5px;">{{ nomUtilisateur(m.utilisateur) }}</td>
            </tr>
            <tr v-if="loading">
              <td colspan="7" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des mouvements…</td>
            </tr>
            <tr v-else-if="!mouvements.length">
              <td colspan="7">
                <BaseEmptyState
                  compact
                  icon="activity"
                  title="Aucun mouvement de stock"
                  :text="filtresActifs ? 'Aucun mouvement ne correspond à ces filtres.' : 'Les entrées, sorties et ajustements de stock apparaîtront ici.'"
                >
                  <button v-if="filtresActifs" type="button" class="btn btn-ghost btn-sm" @click="reinitialiser">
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
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import BaseEmptyState from '../../components/common/BaseEmptyState.vue';
import BasePagination from '../../components/common/BasePagination.vue';
import { exporterLignesCSV } from '../../utils/exports';
import {
  LIBELLES_MOUVEMENT,
  libelleMouvement,
  classeMouvement,
  sensMouvement,
  quantiteSignee,
  nomUtilisateur,
} from '../../utils/mouvements';

const route = useRoute();
const perPage = 25;
const types = Object.entries(LIBELLES_MOUVEMENT).map(([value, label]) => ({ value, label }));

const produits = ref([]);
const mouvements = ref([]);
const resume = ref({});
const page = ref(1);
const total = ref(0);
const loading = ref(true);
const erreur = ref('');

const filtres = ref({
  produitId: String(route.query.produitId || ''),
  type: '',
  debut: '',
  fin: '',
  search: '',
});

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / perPage)));
const filtresActifs = computed(() =>
  ['produitId', 'type', 'debut', 'fin', 'search'].some((cle) => String(filtres.value[cle] || '').trim() !== ''),
);

let rechercheTimer = null;
let requeteId = 0;

async function chargerProduits() {
  try {
    const { data } = await api.get('/produits', { params: { limit: 200, sort: 'nom', order: 'asc' } });
    produits.value = data.data || [];
  } catch {
    produits.value = [];
  }
}

async function charger() {
  const id = ++requeteId;
  loading.value = true;
  erreur.value = '';
  try {
    const params = { page: page.value, limit: perPage };
    const f = filtres.value;
    if (f.produitId) params.produitId = f.produitId;
    if (f.type) params.type = f.type;
    if (f.debut) params.debut = f.debut;
    if (f.fin) params.fin = f.fin;
    const terme = String(f.search || '').trim();
    if (terme) params.search = terme;
    const { data } = await api.get('/stock/mouvements', { params });
    if (id !== requeteId) return;
    mouvements.value = data.data || [];
    resume.value = data.resume || {};
    total.value = data.meta?.total || 0;
  } catch (err) {
    if (id !== requeteId) return;
    mouvements.value = [];
    resume.value = {};
    total.value = 0;
    erreur.value = err.response?.data?.message || 'Impossible de charger les mouvements de stock.';
  } finally {
    if (id === requeteId) loading.value = false;
  }
}

function rechargerDepuisPage1() {
  if (page.value !== 1) page.value = 1;
  else charger();
}

function reinitialiser() {
  filtres.value = { produitId: '', type: '', debut: '', fin: '', search: '' };
}

watch(
  () => [filtres.value.produitId, filtres.value.type, filtres.value.debut, filtres.value.fin],
  () => rechargerDepuisPage1(),
);

watch(
  () => filtres.value.search,
  () => {
    clearTimeout(rechercheTimer);
    rechercheTimer = setTimeout(() => rechargerDepuisPage1(), 300);
  },
);

watch(page, () => charger());

watch(
  () => route.query.produitId,
  (valeur) => {
    const suivant = String(valeur || '');
    if (suivant !== filtres.value.produitId) filtres.value.produitId = suivant;
  },
);

onMounted(() => {
  chargerProduits();
  charger();
});

onBeforeUnmount(() => {
  clearTimeout(rechercheTimer);
  requeteId += 1;
});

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

function exporter() {
  const lignes = mouvements.value.map((m) => ({
    date: formatDateHeure(m.createdAt),
    produit: m.produit?.nom || '',
    referenceProduit: m.produit?.ref || m.produit?.codeBarres || '',
    type: libelleMouvement(m.type),
    quantite: quantiteSignee(m),
    motif: m.motif || '',
    reference: m.reference || '',
    utilisateur: nomUtilisateur(m.utilisateur),
  }));
  exporterLignesCSV(
    `mouvements-stock-${new Date().toISOString().slice(0, 10)}`,
    lignes,
    ['date', 'produit', 'referenceProduit', 'type', 'quantite', 'motif', 'reference', 'utilisateur'],
  );
}
</script>

<style scoped>
.mvt-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
  align-items: end;
}

.mvt-grid .form-group {
  margin-bottom: 0;
}
</style>
