<template>
  <div>
    <h2 class="section-title"><AppIcon name="sparkles" :size="20" /> Prévision de Stock</h2>
    <p style="color:var(--texte-sec);font-size:13px;margin-bottom:16px;">Basé sur la cadence de vente réelle des 30 derniers jours.</p>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="charger">Réessayer</button>
    </div>

    <div class="stat-row" style="margin-bottom:20px;">
      <div class="stat-item"><div class="val">{{ counts.critique }}</div><div class="lbl">Rupture dans -7 jours</div></div>
      <div class="stat-item"><div class="val">{{ counts.alerte }}</div><div class="lbl">Rupture dans 8-15 jours</div></div>
      <div class="stat-item"><div class="val">{{ counts.warning }}</div><div class="lbl">Rupture dans 16-30 jours</div></div>
      <div class="stat-item"><div class="val">{{ counts.ok }}</div><div class="lbl">Stock OK +30 jours</div></div>
    </div>

    <div class="panel">
      <table>
        <thead>
          <tr>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'produit' }" @click="toggleSort('produit')">Produit <AppIcon v-if="sortKey === 'produit'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'stock' }" @click="toggleSort('stock')">Stock actuel <AppIcon v-if="sortKey === 'stock'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'ventesParJour' }" @click="toggleSort('ventesParJour')">Ventes/jour <AppIcon v-if="sortKey === 'ventesParJour'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'joursRestants' }" @click="toggleSort('joursRestants')">Jours restants <AppIcon v-if="sortKey === 'joursRestants'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'dateRupture' }" @click="toggleSort('dateRupture')">Date rupture <AppIcon v-if="sortKey === 'dateRupture'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
            <th><button type="button" class="th-sort" :class="{ 'is-sorted': sortKey === 'qteRecommandee' }" @click="toggleSort('qteRecommandee')">Qté à commander <AppIcon v-if="sortKey === 'qteRecommandee'" :name="sortDir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="11" /></button></th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement de la prévision…</td>
          </tr>
          <tr v-for="l in sortedPrevision" :key="l.p.id">
            <td>
              <AppIcon
                :name="l.icon"
                :size="16"
                :style="{ color: l.urgence === 'rupture' || l.urgence === 'critique' ? 'var(--c-danger)' : l.urgence === 'alert' ? 'var(--c-orange)' : l.urgence === 'warning' ? 'var(--c-warning)' : 'var(--c-success)' }"
              />
              <strong>{{ l.p.nom }}</strong><br><small style="color:var(--texte-sec);">{{ l.p.categorie }}</small>
            </td>
            <td style="text-align:center;font-weight:700;" :style="{ color: l.p.stock === 0 ? 'var(--c-danger)' : 'var(--c-text)' }">{{ l.p.stock }}</td>
            <td style="text-align:center;">{{ l.ventesParJour > 0 ? l.ventesParJour.toFixed(2) : '0' }}</td>
            <td style="text-align:center;">{{ l.joursAffiche }}</td>
            <td style="text-align:center;">{{ l.dateAffiche }}</td>
            <td style="text-align:center;">{{ l.qteRecommandee > 0 ? l.qteRecommandee : '—' }}</td>
          </tr>
          <tr v-if="!loading && !sortedPrevision.length">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucun produit enregistré</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import { useTableSort } from '../../composables/useTableSort';

const produits = ref([]);
const ventesParProduit = ref({});
const loading = ref(true);
const erreur = ref('');

const prevision = computed(() => {
  const now = new Date();
  const il_y_a_30j = new Date(now); il_y_a_30j.setDate(il_y_a_30j.getDate() - 30);
  const d30 = il_y_a_30j.toISOString().split('T')[0];

  return produits.value.map(p => {
    const qteVendue30j = ventesParProduit.value[p.id] || 0;
    const ventesParJour = qteVendue30j / 30;
    let joursRestants = null, dateRupture = null, urgence = 'sans-historique';
    if (ventesParJour > 0) {
      joursRestants = p.stock > 0 ? Math.floor(p.stock / ventesParJour) : 0;
      const dr = new Date(now); dr.setDate(dr.getDate() + joursRestants);
      dateRupture = dr.toISOString().split('T')[0];
      if (joursRestants <= 7) urgence = 'critique';
      else if (joursRestants <= 15) urgence = 'alert';
      else if (joursRestants <= 30) urgence = 'warning';
      else urgence = 'ok';
    } else {
      if (p.stock === 0) urgence = 'rupture';
      else urgence = 'sans-historique';
    }
    const qteRecommandee = ventesParJour > 0 ? Math.max(0, Math.ceil(ventesParJour * 45) - p.stock) : 0;
    const icon = urgence === 'critique' || urgence === 'rupture' ? 'x-circle' : urgence === 'alert' ? 'alert-triangle' : urgence === 'warning' ? 'clock' : 'check-circle';
    const joursAffiche = urgence === 'rupture' ? 'RUPTURE' : joursRestants === null ? 'Sans données' : joursRestants + ' j';
    const dateAffiche = dateRupture && urgence !== 'sans-historique' && urgence !== 'ok' ? formatDate(dateRupture) : 'OK';
    return { p, qteVendue30j, ventesParJour, joursRestants, dateRupture, urgence, qteRecommandee, icon, joursAffiche, dateAffiche };
  }).sort((a, b) => {
    const ordre = { critique: 0, rupture: 0, alert: 1, warning: 2, ok: 3, 'sans-historique': 4 };
    return (ordre[a.urgence] || 5) - (ordre[b.urgence] || 5);
  });
});

const previsionColumns = {
  produit: (l) => l?.p?.nom,
  stock: (l) => l?.p?.stock,
  ventesParJour: (l) => l?.ventesParJour,
  joursRestants: (l) => l?.joursRestants,
  dateRupture: (l) => l?.dateRupture,
  qteRecommandee: (l) => l?.qteRecommandee,
  urgence: (l) => l?.urgence,
};
const { sortKey, sortDir, toggleSort, sorted: sortedPrevision } = useTableSort(prevision, previsionColumns);

const counts = computed(() => {
  let critique = 0, alerte = 0, warning = 0, ok = 0;
  prevision.value.forEach(l => {
    if (l.urgence === 'critique' || l.urgence === 'rupture') critique++;
    else if (l.urgence === 'alert') alerte++;
    else if (l.urgence === 'warning') warning++;
    else ok++;
  });
  return { critique, alerte, warning, ok };
});

onMounted(charger);

async function charger() {
  loading.value = true;
  erreur.value = '';
  try {
    const [prodRes, cmdRes] = await Promise.all([
      api.get('/produits?limit=200'),
      api.get('/commandes?limit=200'),
    ]);
    produits.value = prodRes.data.data || [];
    // Calculer les ventes par produit sur 30 jours
    const now = new Date();
    const il_y_a_30j = new Date(now); il_y_a_30j.setDate(il_y_a_30j.getDate() - 30);
    const d30 = il_y_a_30j.toISOString().split('T')[0];
    const vp = {};
    (cmdRes.data.data || []).filter(c => c.statut === 'LIVREE' && c.date >= d30).forEach(c => {
      (c.lignes || []).forEach(l => {
        vp[l.produitId] = (vp[l.produitId] || 0) + l.qte;
      });
    });
    ventesParProduit.value = vp;
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger la prévision de stock.';
  }
  finally { loading.value = false; }
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
