<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="upload" :size="20" /> Exports de données</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Téléchargez vos données au format CSV (compatible Excel, séparateur point-virgule, encodage UTF-8).
        </p>
      </div>
    </div>

    <div v-if="message" class="alert alert-vert" style="margin-bottom:16px;"><AppIcon name="check-circle" :size="16" /> {{ message }}</div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>

    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="calendar" :size="16" /> Période (optionnelle)</h3></div>
      <div class="panel-body">
        <div class="form-grid form-grid-2">
          <div class="form-group"><label>Date de début</label><input type="date" v-model="debut"></div>
          <div class="form-group"><label>Date de fin</label><input type="date" v-model="fin"></div>
        </div>
        <p style="font-size:12px;color:var(--texte-sec);margin:0;">
          La période s'applique aux commandes, achats et écritures comptables. Laisser vide pour tout exporter.
        </p>
      </div>
    </div>

    <div class="kpi-grid" style="grid-template-columns:repeat(auto-fill, minmax(260px, 1fr));">
      <div v-for="entite in entites" :key="entite.id" class="panel" style="margin:0;">
        <div class="panel-body">
          <div style="margin-bottom:6px;color:var(--c-blue);"><AppIcon :name="icone(entite.id)" :size="26" /></div>
          <h3 style="margin:0 0 4px;font-size:15px;">{{ entite.nom }}</h3>
          <p style="font-size:12px;color:var(--texte-sec);margin:0 0 12px;min-height:32px;">{{ entite.description }}</p>
          <button class="btn btn-view btn-sm" @click="exporter(entite)" :disabled="enCours === entite.id">
            <AppIcon :name="enCours === entite.id ? 'clock' : 'download'" :size="14" />
            {{ enCours === entite.id ? 'Préparation…' : 'Télécharger CSV' }}
          </button>
        </div>
      </div>
    </div>

    <div class="panel" style="margin-top:16px;">
      <div class="panel-head"><h3><AppIcon name="lightbulb" :size="16" /> Bon à savoir</h3></div>
      <div class="panel-body" style="font-size:13px;color:var(--texte-sec);">
        <p style="margin:0 0 6px;">• Les fichiers s'ouvrent directement dans Excel ou LibreOffice (double-clic).</p>
        <p style="margin:0 0 6px;">• Les montants sont exportés en nombres, sans séparateur de milliers, pour permettre les calculs.</p>
        <p style="margin:0;">• Chaque export est limité aux données de votre entreprise (isolation multi-tenant).</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';
import { telechargerExport } from '../../utils/exports';

const entites = ref([]);
const debut = ref('');
const fin = ref('');
const enCours = ref('');
const message = ref('');
const erreur = ref('');

onMounted(async () => {
  try {
    const { data } = await api.get('/exports');
    entites.value = data;
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger la liste des exports.';
  }
});

async function exporter(entite) {
  enCours.value = entite.id;
  erreur.value = '';
  message.value = '';
  try {
    const nom = await telechargerExport(entite.id, { debut: debut.value, fin: fin.value });
    message.value = `Export « ${entite.nom} » téléchargé (${nom}).`;
    setTimeout(() => { message.value = ''; }, 6000);
  } catch (err) {
    erreur.value =
      err.response?.data?.message ||
      "Erreur lors de l'export. Vérifiez les dates puis réessayez.";
  } finally {
    enCours.value = '';
  }
}

function icone(id) {
  return {
    clients: 'store',
    produits: 'package',
    commandes: 'cart',
    achats: 'clipboard',
    stock: 'package',
    ecritures: 'book',
  }[id] || 'file-text';
}
</script>
