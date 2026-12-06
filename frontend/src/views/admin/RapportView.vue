<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <select v-model="moisSelectionne" @change="chargerRapport" aria-label="Choisir le mois du rapport" class="search-bar" style="min-width:190px;">
          <option v-for="m in moisDisponibles" :key="m.valeur" :value="m.valeur">{{ m.libelle }}</option>
        </select>
        <button class="btn btn-ghost" @click="chargerRapport" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
      </div>
      <button class="btn btn-nouveau" @click="imprimer" :disabled="!rapport || loading"><AppIcon name="printer" :size="15" /> Imprimer / Exporter en PDF</button>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>

    <div v-if="loading" class="panel"><div class="panel-body text-center" style="padding:40px;color:var(--texte-sec);"><AppIcon name="clock" :size="16" /> Chargement du rapport...</div></div>

    <template v-else-if="rapport">
      <div class="kpi-grid">
        <div class="kpi bleu">
          <div class="kpi-label">Chiffre d'affaires</div>
          <div class="kpi-val">{{ formatMontant(rapport.ca) }}</div>
          <div class="kpi-sub">FCFA · commandes livrées</div>
        </div>
        <div class="kpi vert">
          <div class="kpi-label">Bénéfice net</div>
          <div class="kpi-val">{{ formatMontant(rapport.benefice) }}</div>
          <div class="kpi-sub">FCFA après coûts et livraisons</div>
        </div>
        <div class="kpi or">
          <div class="kpi-label">Marge nette</div>
          <div class="kpi-val">{{ rapport.marge }}%</div>
          <div class="kpi-sub">Sur le chiffre d'affaires</div>
        </div>
        <div class="kpi rouge">
          <div class="kpi-label">Créances en cours</div>
          <div class="kpi-val">{{ formatMontant(rapport.totalCreances) }}</div>
          <div class="kpi-sub">{{ rapport.nbCreances }} commande(s) à recouvrer</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h3><AppIcon name="trending-up" :size="16" /> Détail de l'activité — {{ rapport.libelleMois }}</h3></div>
          <div class="panel-body" style="padding:0;">
            <table>
              <tbody>
                <tr><td>Commandes enregistrées</td><td class="text-right"><strong>{{ rapport.nbCommandes }}</strong></td></tr>
                <tr><td>Commandes livrées</td><td class="text-right"><strong style="color:var(--vert);">{{ rapport.nbLivrees }}</strong></td></tr>
                <tr><td>Commandes annulées</td><td class="text-right"><strong style="color:var(--rouge);">{{ rapport.nbAnnulees }}</strong></td></tr>
                <tr><td>Panier moyen</td><td class="text-right"><strong>{{ formatMontant(rapport.panierMoyen) }} FCFA</strong></td></tr>
                <tr><td>Coût des produits vendus</td><td class="text-right">{{ formatMontant(rapport.coutAchatVendu) }} FCFA</td></tr>
                <tr><td>Dépenses d'approvisionnement</td><td class="text-right">{{ formatMontant(rapport.coutAppro) }} FCFA</td></tr>
                <tr><td>Commissions livreurs + carburant</td><td class="text-right">{{ formatMontant(rapport.commissions) }} FCFA</td></tr>
                <tr><td>Valeur du stock</td><td class="text-right">{{ formatMontant(rapport.valeurStock) }} FCFA</td></tr>
                <tr><td>Produits en alerte de stock</td><td class="text-right"><strong :style="{ color: rapport.alertesStock ? 'var(--rouge)' : 'var(--vert)' }">{{ rapport.alertesStock }}</strong></td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h3><AppIcon name="chart-bar" :size="16" /> Évolution du CA (6 mois)</h3></div>
          <div class="panel-body">
            <div class="chart-bar-wrap" style="height:170px;">
              <div v-for="e in rapport.evolution" :key="e.mois" class="chart-bar-col" :title="e.libelle + ' : ' + formatMontant(e.ca) + ' FCFA'">
                <div class="chart-bar-val">{{ formatMontantCourt(e.ca) }}</div>
                <div class="chart-bar" :style="{ height: hauteurBarre(e.ca) + '%' }"></div>
                <div class="chart-bar-lbl">{{ e.libelle }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h3><AppIcon name="trophy" :size="16" /> Top 5 clients du mois</h3></div>
          <div class="panel-body" style="padding:0;">
            <table>
              <thead><tr><th>Client</th><th class="text-right">CA</th></tr></thead>
              <tbody>
                <tr v-for="c in rapport.topClients" :key="c.nom"><td>{{ c.nom }}</td><td class="text-right"><strong>{{ formatMontant(c.ca) }} FCFA</strong></td></tr>
                <tr v-if="!rapport.topClients.length"><td colspan="2" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune donnée</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h3><AppIcon name="package" :size="16" /> Top 5 produits du mois</h3></div>
          <div class="panel-body" style="padding:0;">
            <table>
              <thead><tr><th>Produit</th><th class="text-right">Qté</th><th class="text-right">CA</th></tr></thead>
              <tbody>
                <tr v-for="p in rapport.topProduits" :key="p.nom"><td>{{ p.nom }}</td><td class="text-right">{{ p.qte }}</td><td class="text-right">{{ formatMontant(p.ca) }} FCFA</td></tr>
                <tr v-if="!rapport.topProduits.length"><td colspan="3" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune donnée</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="folder" :size="16" /> Répartition du CA par catégorie</h3></div>
        <div class="panel-body" style="padding:0;">
          <table>
            <thead><tr><th>Catégorie</th><th class="text-right">CA</th><th class="text-right">Part</th></tr></thead>
            <tbody>
              <tr v-for="cat in rapport.repartitionCategories" :key="cat.categorie">
                <td>{{ cat.categorie }}</td>
                <td class="text-right">{{ formatMontant(cat.ca) }} FCFA</td>
                <td class="text-right">{{ partCategorie(cat.ca) }}%</td>
              </tr>
              <tr v-if="!rapport.repartitionCategories.length"><td colspan="3" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucune donnée</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';
import { formatMontant, imprimerDocument, urlLogoAbsolue, echapperHtml } from '../../utils/documents';

const moisDisponibles = ref([]);
const moisSelectionne = ref('');
const rapport = ref(null);
const parametres = ref({});
const loading = ref(true);
const erreur = ref('');

onMounted(async () => {
  try {
    const [{ data: mois }, { data: params }] = await Promise.all([
      api.get('/rapports/mois-disponibles'),
      api.get('/parametres'),
    ]);
    moisDisponibles.value = mois;
    parametres.value = params;
    moisSelectionne.value = mois[0]?.valeur || new Date().toISOString().slice(0, 7);
    await chargerRapport();
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les mois disponibles.';
    loading.value = false;
  }
});

async function chargerRapport() {
  if (!moisSelectionne.value) return;
  loading.value = true;
  erreur.value = '';
  try {
    const { data } = await api.get(`/rapports/mensuel?mois=${moisSelectionne.value}`);
    rapport.value = data;
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger le rapport.';
  } finally {
    loading.value = false;
  }
}

function formatMontantCourt(n) {
  const valeur = Number(n || 0);
  if (valeur >= 1000000) return (valeur / 1000000).toFixed(1) + 'M';
  if (valeur >= 1000) return Math.round(valeur / 1000) + 'k';
  return String(valeur);
}

function hauteurBarre(ca) {
  const max = Math.max(...(rapport.value?.evolution || []).map((e) => e.ca), 1);
  return Math.max(6, Math.round((Number(ca || 0) / max) * 100));
}

function partCategorie(ca) {
  const total = (rapport.value?.repartitionCategories || []).reduce((s, c) => s + c.ca, 0);
  return total > 0 ? Math.round((ca / total) * 100) : 0;
}

function imprimer() {
  if (!rapport.value) return;
  const r = rapport.value;
  const p = parametres.value;
  const logo = urlLogoAbsolue(p.logoUrl);

  const lignesTopClients = r.topClients.length
    ? r.topClients.map((c, i) => `<tr style="background:${i % 2 === 0 ? '#fff' : '#F8FAFF'};"><td style="padding:7px 10px;border-bottom:1px solid #ECEFF1;font-size:12px;">${echapperHtml(c.nom)}</td><td style="padding:7px 10px;border-bottom:1px solid #ECEFF1;text-align:right;font-size:12px;font-weight:700;">${formatMontant(c.ca)}</td></tr>`).join('')
    : '<tr><td style="padding:10px;color:#90A4AE;font-size:12px;">Aucune donnée</td></tr>';

  const lignesTopProduits = r.topProduits.length
    ? r.topProduits.map((pr, i) => `<tr style="background:${i % 2 === 0 ? '#fff' : '#F8FAFF'};"><td style="padding:7px 10px;border-bottom:1px solid #ECEFF1;font-size:12px;">${echapperHtml(pr.nom)}</td><td style="padding:7px 10px;border-bottom:1px solid #ECEFF1;text-align:right;font-size:12px;">${pr.qte} unités</td></tr>`).join('')
    : '<tr><td style="padding:10px;color:#90A4AE;font-size:12px;">Aucune donnée</td></tr>';

  const html = `
    <div style="max-width:760px;margin:0 auto;font-family:'Segoe UI',Arial,sans-serif;padding:24px;">
      <div style="text-align:center;margin-bottom:24px;padding-bottom:16px;border-bottom:3px solid #0D47A1;">
        <img src="${logo}" alt="Logo" style="width:80px;height:80px;object-fit:contain;margin-bottom:6px;">
        <div style="font-size:26px;font-weight:900;color:#0D47A1;letter-spacing:1px;">${echapperHtml(p.nomEntreprise || 'CHAMS ENTREPRISE GROUPS')}</div>
        <div style="font-size:12px;color:#546E7A;">${echapperHtml(p.slogan || '')}</div>
        <div style="font-size:12px;color:#546E7A;">${echapperHtml(p.adresse || '')}${p.telephone ? ' · ' + echapperHtml(p.telephone) : ''}</div>
        <div style="font-size:18px;font-weight:700;color:#F9A825;margin-top:10px;">RAPPORT MENSUEL — ${echapperHtml(r.libelleMois.toUpperCase())}</div>
        <div style="font-size:11px;color:#90A4AE;margin-top:4px;">Généré le ${new Date(r.genereLe).toLocaleDateString('fr-FR')}</div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px;margin-bottom:24px;">
        <div style="background:#E3F2FD;border-radius:8px;padding:12px;text-align:center;"><div style="font-size:17px;font-weight:700;color:#0D47A1;">${formatMontant(r.ca)}</div><div style="font-size:10px;color:#546E7A;">CA (FCFA)</div></div>
        <div style="background:#E8F5E9;border-radius:8px;padding:12px;text-align:center;"><div style="font-size:17px;font-weight:700;color:#2E7D32;">${formatMontant(r.benefice)}</div><div style="font-size:10px;color:#546E7A;">Bénéfice net</div></div>
        <div style="background:#FFF9C4;border-radius:8px;padding:12px;text-align:center;"><div style="font-size:17px;font-weight:700;color:#E65100;">${r.marge}%</div><div style="font-size:10px;color:#546E7A;">Marge nette</div></div>
        <div style="background:#F4F6F9;border-radius:8px;padding:12px;text-align:center;"><div style="font-size:17px;font-weight:700;color:#0D47A1;">${r.nbLivrees}</div><div style="font-size:10px;color:#546E7A;">Commandes livrées</div></div>
      </div>

      <div style="background:#1565C0;color:white;padding:8px 14px;border-radius:6px;font-size:13px;font-weight:700;margin-bottom:10px;">Détail de l'activité commerciale</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
        ${[
          ['Commandes enregistrées', r.nbCommandes],
          ['Commandes livrées', r.nbLivrees],
          ['Commandes annulées', r.nbAnnulees],
          ['Panier moyen', formatMontant(r.panierMoyen) + ' FCFA'],
          ['Coût des produits vendus', formatMontant(r.coutAchatVendu) + ' FCFA'],
          ['Dépenses d’approvisionnement', formatMontant(r.coutAppro) + ' FCFA'],
          ['Commissions livreur + carburant', formatMontant(r.commissions) + ' FCFA'],
          ['Créances en cours', formatMontant(r.totalCreances) + ' FCFA'],
          ['Produits en alerte de stock', r.alertesStock],
        ].map(([label, valeur], i) => `<tr style="background:${i % 2 === 0 ? '#F8FAFF' : '#fff'};"><td style="padding:8px 12px;font-size:12px;border-bottom:1px solid #ECEFF1;">${label}</td><td style="padding:8px 12px;text-align:right;font-size:12px;font-weight:700;border-bottom:1px solid #ECEFF1;">${valeur}</td></tr>`).join('')}
      </table>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px;">
        <div>
          <div style="background:#2E7D32;color:white;padding:8px 14px;border-radius:6px;font-size:13px;font-weight:700;margin-bottom:8px;">Top 5 clients du mois</div>
          <table style="width:100%;border-collapse:collapse;">${lignesTopClients}</table>
        </div>
        <div>
          <div style="background:#F9A825;color:#0D47A1;padding:8px 14px;border-radius:6px;font-size:13px;font-weight:700;margin-bottom:8px;">Top 5 produits du mois</div>
          <table style="width:100%;border-collapse:collapse;">${lignesTopProduits}</table>
        </div>
      </div>

      <div style="text-align:center;margin-top:20px;padding-top:14px;border-top:1px solid #ECEFF1;font-size:11px;color:#90A4AE;">
        ${echapperHtml(p.mentionsLegales || '')}<br>
        Rapport généré automatiquement par le logiciel de gestion ${echapperHtml(p.nomEntreprise || 'CHAMS ENTREPRISE GROUPS')}
      </div>
    </div>
  `;

  imprimerDocument(html, `Rapport mensuel ${r.libelleMois}`);
}
</script>
