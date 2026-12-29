<template>
  <div>
    <h2 class="section-title"><AppIcon name="bell" :size="20" /> Centre d'alertes</h2>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="charger">Réessayer</button>
    </div>

    <!-- Alertes stock -->
    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="package" :size="16" /> Stock : ruptures et stock faible</h3>
        <div class="row">
          <button class="btn btn-ghost btn-sm" @click="exporterAlertes" :disabled="loading"><AppIcon name="download" :size="14" /> Exporter</button>
          <button v-if="peutProduits" class="btn btn-info btn-sm" @click="$router.push('/admin/produits')"><AppIcon name="package" :size="15" /> Gérer le stock</button>
        </div>
      </div>
      <div class="panel-body" style="padding:0;">
        <table v-if="!loading">
          <thead><tr><th>Produit</th><th>Catégorie</th><th>Stock</th><th>Seuil</th><th>Niveau</th></tr></thead>
          <tbody>
            <tr v-for="p in alertes.ruptures" :key="'r'+p.id">
              <td><strong>{{ p.nom }}</strong></td>
              <td>{{ p.categorie }}</td>
              <td style="font-weight:700;color:var(--rouge);">{{ p.stock }}</td>
              <td>{{ p.seuilAlerte }}</td>
              <td><span class="badge badge-rouge">Rupture</span></td>
            </tr>
            <tr v-for="p in alertes.faibles" :key="'f'+p.id">
              <td><strong>{{ p.nom }}</strong></td>
              <td>{{ p.categorie }}</td>
              <td style="font-weight:700;color:var(--orange);">{{ p.stock }}</td>
              <td>{{ p.seuilAlerte }}</td>
              <td><span class="badge badge-or">Stock faible</span></td>
            </tr>
            <tr v-if="!alertes.ruptures.length && !alertes.faibles.length">
              <td colspan="5" class="text-center" style="color:var(--vert);padding:24px;"><AppIcon name="check-circle" :size="16" /> Aucune alerte de stock</td>
            </tr>
          </tbody>
        </table>
        <div v-else class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des alertes…</div>
      </div>
    </div>

    <!-- Alertes péremption -->
    <div class="panel">
      <div class="panel-head">
        <h3><AppIcon name="calendar" :size="16" /> Péremption : lots périmés ou proches (≤ {{ alertes.seuilPeremptionJours }} j)</h3>
        <div class="row">
          <button class="btn btn-ghost btn-sm" @click="exporterPeremption" :disabled="loading || !totalPeremption"><AppIcon name="download" :size="14" /> Exporter</button>
          <button v-if="peutPeremption" class="btn btn-info btn-sm" @click="$router.push('/admin/achats/peremption')"><AppIcon name="calendar" :size="15" /> Voir les péremptions</button>
        </div>
      </div>
      <div class="panel-body" style="padding:0;">
        <table v-if="!loading">
          <thead><tr><th>Produit</th><th>Lot</th><th>Péremption</th><th>Stock</th><th>Niveau</th></tr></thead>
          <tbody>
            <tr v-for="p in alertes.perimes" :key="'pe'+p.id">
              <td><strong>{{ p.nom }}</strong></td>
              <td>{{ p.numeroLot || '—' }}</td>
              <td>{{ formaterDatePeremption(p.datePeremption) }}</td>
              <td style="font-weight:700;color:var(--rouge);">{{ p.stock }}</td>
              <td>
                <span class="badge badge-rouge">Périmé</span>
                <small style="color:var(--texte-sec);margin-left:6px;">{{ libelleEcheance(p.joursAvantPeremption) }}</small>
              </td>
            </tr>
            <tr v-for="p in alertes.bientotPerimes" :key="'pp'+p.id">
              <td><strong>{{ p.nom }}</strong></td>
              <td>{{ p.numeroLot || '—' }}</td>
              <td>{{ formaterDatePeremption(p.datePeremption) }}</td>
              <td style="font-weight:700;color:var(--orange);">{{ p.stock }}</td>
              <td>
                <span class="badge badge-or">Bientôt périmé</span>
                <small style="color:var(--texte-sec);margin-left:6px;">{{ libelleEcheance(p.joursAvantPeremption) }}</small>
              </td>
            </tr>
            <tr v-if="!alertes.perimes.length && !alertes.bientotPerimes.length">
              <td colspan="5" class="text-center" style="color:var(--vert);padding:24px;"><AppIcon name="check-circle" :size="16" /> Aucune alerte de péremption</td>
            </tr>
          </tbody>
        </table>
        <div v-else class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des alertes…</div>
      </div>
    </div>

    <!-- Créances -->
    <div v-if="peutCreances" class="panel">
      <div class="panel-head"><h3><AppIcon name="credit-card" :size="16" /> Créances à recouvrer</h3>
        <div class="row">
          <button class="btn btn-ghost btn-sm" @click="exporterCreances" :disabled="loading || !creances.length"><AppIcon name="download" :size="14" /> Exporter</button>
          <button v-if="peutFinances" class="btn btn-info btn-sm" @click="$router.push('/admin/finances')"><AppIcon name="wallet" :size="15" /> Voir les finances</button>
        </div>
      </div>
      <div class="panel-body" style="padding:0;">
        <table v-if="!loading">
          <thead><tr><th>Client</th><th>Commande</th><th>Reste à payer</th><th>Échéance</th></tr></thead>
          <tbody>
            <tr v-for="c in creances" :key="c.commande.id">
              <td><strong>{{ c.commande.clientNom }}</strong></td>
              <td>{{ c.commande.num }}</td>
              <td style="color:var(--rouge);font-weight:700;">{{ formatMoney(c.reste) }} FCFA</td>
              <td>{{ c.commande.echeance ? formatDate(c.commande.echeance) : '—' }} <span v-if="c.retard" class="badge badge-rouge">En retard</span></td>
            </tr>
            <tr v-if="!creances.length">
              <td colspan="4" class="text-center" style="color:var(--vert);padding:24px;"><AppIcon name="check-circle" :size="16" /> Aucune créance en attente</td>
            </tr>
          </tbody>
        </table>
        <div v-else class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des créances…</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import { exporterLignesCSV } from '../../utils/exports';
import { formaterDatePeremption, libelleEcheance } from '../../utils/peremption';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutCreances = computed(() => can(role.value, 'finances.creances'));
const peutFinances = computed(() => can(role.value, 'screen.finances'));
const peutProduits = computed(() => can(role.value, 'screen.produits'));
const peutPeremption = computed(() => can(role.value, 'screen.peremption'));

const alertes = ref({
  ruptures: [],
  faibles: [],
  total: 0,
  perimes: [],
  bientotPerimes: [],
  seuilPeremptionJours: 30,
});
const totalPeremption = computed(
  () => (alertes.value.perimes?.length || 0) + (alertes.value.bientotPerimes?.length || 0),
);
const creances = ref([]);
const loading = ref(true);
const erreur = ref('');

function exporterAlertes() {
  exporterLignesCSV('alertes-stock', [
    ...(alertes.value.ruptures || []).map((p) => ({ ...p, niveau: 'Rupture' })),
    ...(alertes.value.faibles || []).map((p) => ({ ...p, niveau: 'Stock faible' })),
  ], ['nom', 'categorie', 'stock', 'seuilAlerte', 'niveau']);
}

function exporterPeremption() {
  const lignes = [
    ...(alertes.value.perimes || []).map((p) => ({ ...p, niveau: 'Périmé' })),
    ...(alertes.value.bientotPerimes || []).map((p) => ({ ...p, niveau: 'Bientôt périmé' })),
  ].map((p) => ({
    nom: p.nom,
    categorie: p.categorie,
    numeroLot: p.numeroLot || '',
    datePeremption: formaterDatePeremption(p.datePeremption),
    joursAvantPeremption: p.joursAvantPeremption,
    stock: p.stock,
    niveau: p.niveau,
  }));
  exporterLignesCSV('alertes-peremption', lignes, [
    'nom', 'categorie', 'numeroLot', 'datePeremption', 'joursAvantPeremption', 'stock', 'niveau',
  ]);
}

function exporterCreances() {
  exporterLignesCSV('alertes-creances', creances.value, ['clientNom', 'commande', 'reste', 'retard']);
}

async function charger() {
  loading.value = true;
  erreur.value = '';
  try {
    const requetes = [api.get('/produits/alertes')];
    if (peutCreances.value) requetes.push(api.get('/finances/creances'));
    const [a, c] = await Promise.all(requetes);
    const dataAlertes = a.data || {};
    alertes.value = {
      ruptures: Array.isArray(dataAlertes.ruptures) ? dataAlertes.ruptures : [],
      faibles: Array.isArray(dataAlertes.faibles) ? dataAlertes.faibles : [],
      total: dataAlertes.total || 0,
      perimes: Array.isArray(dataAlertes.perimes) ? dataAlertes.perimes : [],
      bientotPerimes: Array.isArray(dataAlertes.bientotPerimes) ? dataAlertes.bientotPerimes : [],
      seuilPeremptionJours: dataAlertes.seuilPeremptionJours || 30,
    };
    creances.value = peutCreances.value && Array.isArray(c?.data) ? c.data : [];
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger le centre d\'alertes. Vérifiez votre connexion et réessayez.';
  } finally {
    loading.value = false;
  }
}

onMounted(charger);

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
