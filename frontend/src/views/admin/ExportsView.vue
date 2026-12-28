<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="upload" :size="20" /> Exports & imports de données</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Téléchargez vos données en CSV (compatible Excel, séparateur point-virgule, encodage UTF-8) ou importez produits et fournisseurs.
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

    <div v-if="peutImporter" class="panel" style="margin-top:16px;">
      <div class="panel-head"><h3><AppIcon name="upload" :size="16" /> Importer des données (CSV)</h3></div>
      <div class="panel-body">
        <p style="font-size:13px;color:var(--texte-sec);margin:0 0 12px;">
          Fichier CSV avec séparateur « ; » ou « , » et colonne <strong>nom</strong> obligatoire.
          Les produits existants (même code-barres ou même nom) sont mis à jour, les autres sont créés.
        </p>
        <div class="form-grid form-grid-2">
          <div class="form-group">
            <label>Type de données</label>
            <select v-model="importType" aria-label="Type de données à importer">
              <option value="produits">Produits</option>
              <option value="fournisseurs">Fournisseurs</option>
            </select>
          </div>
          <div class="form-group">
            <label>Fichier CSV</label>
            <input type="file" accept=".csv,text/csv" aria-label="Fichier CSV à importer" @change="lireFichier">
            <span v-if="fichierNom" style="font-size:12px;color:var(--texte-sec);">Fichier sélectionné : {{ fichierNom }}</span>
          </div>
        </div>
        <div class="form-group" style="margin-bottom:10px;">
          <label>Contenu CSV (modifiable)</label>
          <textarea
            v-model="csvData"
            rows="5"
            :placeholder="csvModele"
            aria-label="Contenu CSV à importer"
            style="font-family:monospace;font-size:12px;"
          ></textarea>
        </div>
        <div class="row" style="flex-wrap:wrap;gap:8px;">
          <button type="button" class="btn btn-ghost btn-sm" @click="telechargerModele">
            <AppIcon name="download" :size="14" /> Modèle CSV
          </button>
          <button type="button" class="btn btn-view btn-sm" @click="lancerImport(true)" :disabled="!!importEnCours || !csvData.trim()">
            <AppIcon :name="importEnCours === 'apercu' ? 'clock' : 'search'" :size="14" />
            {{ importEnCours === 'apercu' ? 'Vérification…' : 'Vérifier (aperçu)' }}
          </button>
          <button type="button" class="btn btn-nouveau btn-sm" @click="lancerImport(false)" :disabled="!!importEnCours || !csvData.trim()">
            <AppIcon :name="importEnCours === 'import' ? 'clock' : 'upload'" :size="14" />
            {{ importEnCours === 'import' ? 'Import…' : 'Importer' }}
          </button>
        </div>
        <div v-if="importErreur" class="alert alert-rouge" style="margin-top:12px;">
          <AppIcon name="alert-triangle" :size="16" /> {{ importErreur }}
        </div>
        <div
          v-if="importResultat"
          class="alert"
          :class="importResultat.ignores ? 'alert-or' : 'alert-vert'"
          style="margin-top:12px;display:block;"
        >
          <strong>{{ importResultat.dryRun ? 'Aperçu (aucune donnée enregistrée)' : 'Import terminé' }} :</strong>
          {{ importResultat.total }} ligne(s) — {{ importResultat.crees }} création(s),
          {{ importResultat.misAJour }} mise(s) à jour, {{ importResultat.ignores }} ignorée(s).
          <ul v-if="importResultat.erreurs?.length" style="margin:8px 0 0 18px;padding:0;font-size:12px;">
            <li v-for="(e, i) in importResultat.erreurs" :key="i">Ligne {{ e.ligne }} : {{ e.message }}</li>
          </ul>
        </div>
        <p style="font-size:12px;color:var(--texte-sec);margin:12px 0 0;">
          Colonnes produits : nom, categorie, stock, seuilAlerte, prixAchat, prixVente, codeBarres, ref, fournisseur.<br>
          Colonnes fournisseurs : nom, contact, tel, email, adresse, delaiLivraison, conditionsPaiement.
        </p>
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
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import { telechargerExport } from '../../utils/exports';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const role = computed(() => auth.user?.role);
const peutImporter = computed(() => can(role.value, 'imports.csv'));

const entites = ref([]);
const debut = ref('');
const fin = ref('');
const enCours = ref('');
const message = ref('');
const erreur = ref('');

// --- Import CSV ---
const importType = ref('produits');
const csvData = ref('');
const fichierNom = ref('');
const importEnCours = ref('');
const importErreur = ref('');
const importResultat = ref(null);

function modeleCsv(type) {
  if (type === 'fournisseurs') {
    return 'nom;contact;tel;email;adresse;delaiLivraison;conditionsPaiement\nFournisseur exemple;Awa Kone;+2250700000000;contact@exemple.ci;Abidjan;7;30 jours net';
  }
  return 'nom;categorie;stock;seuilAlerte;prixAchat;prixVente;codeBarres;ref;fournisseur\nProduit exemple;Boissons;20;5;1000;1500;6001234567890;REF-001;Grossiste CI';
}

const csvModele = computed(() => modeleCsv(importType.value));

function lireFichier(event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  fichierNom.value = file.name;
  importResultat.value = null;
  importErreur.value = '';
  const reader = new FileReader();
  reader.onload = () => {
    csvData.value = String(reader.result || '');
  };
  reader.onerror = () => {
    importErreur.value = 'Impossible de lire le fichier sélectionné.';
  };
  reader.readAsText(file, 'utf-8');
  event.target.value = '';
}

function telechargerModele() {
  const blob = new Blob(['\uFEFF' + modeleCsv(importType.value) + '\n'], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = `modele-import-${importType.value}.csv`;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  URL.revokeObjectURL(url);
}

async function lancerImport(dryRun) {
  if (importEnCours.value) return;
  importErreur.value = '';
  importResultat.value = null;
  if (!csvData.value.trim()) {
    importErreur.value = 'Collez ou chargez un contenu CSV avant de lancer l’import.';
    return;
  }
  importEnCours.value = dryRun ? 'apercu' : 'import';
  try {
    const { data } = await api.post('/imports/csv', {
      type: importType.value,
      csvData: csvData.value,
      dryRun,
    });
    importResultat.value = data;
    if (!dryRun && data.crees + data.misAJour > 0) {
      message.value = `Import ${data.type} terminé : ${data.crees} création(s), ${data.misAJour} mise(s) à jour.`;
      setTimeout(() => { message.value = ''; }, 6000);
    }
  } catch (err) {
    importErreur.value = err.response?.data?.message || 'Erreur lors de l’import CSV.';
  } finally {
    importEnCours.value = '';
  }
}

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
