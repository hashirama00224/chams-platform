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
            </tr>
          </thead>
          <tbody>
            <tr v-for="commande in sortedCommandes" :key="commande.id">
              <td>{{ formatDateCourte(commande.date) }}</td>
              <td>{{ commande.fournisseur?.nom || '—' }}</td>
              <td class="text-right">{{ commande.lignes?.length || 0 }}</td>
              <td class="text-right"><strong>{{ formatMontant(commande.total) }} FCFA</strong></td>
              <td><span class="badge badge-or">À réceptionner</span></td>
            </tr>
            <tr v-if="loading">
              <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:18px;">Chargement des commandes…</td>
            </tr>
            <tr v-else-if="!sortedCommandes.length">
              <td colspan="5" class="text-center" style="color:var(--texte-sec);padding:18px;">
                Aucune commande fournisseur générée pour l'instant.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import { formatMontant, formatDateCourte } from '../../utils/documents';
import { useTableSort } from '../../composables/useTableSort';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutGenerer = computed(() => can(role.value, 'approvisionnements.generer'));

const groupes = ref([]);
const resume = ref({ nbProduits: 0, nbFournisseurs: 0, coutTotal: 0 });
const commandesGenerees = ref([]);
const loading = ref(true);
const saving = ref(false);
const message = ref('');
const erreur = ref('');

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

onMounted(charger);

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
</script>
