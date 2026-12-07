<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="file-stack" :size="20" /> Proposition commerciale</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Sélectionnez un client, ajustez les quantités, puis imprimez ou envoyez la proposition par WhatsApp.
        </p>
      </div>
      <div class="gap-8">
        <button class="btn btn-ghost" @click="chargerClients"><AppIcon name="refresh" :size="15" /> Actualiser</button>
        <button class="btn btn-view" @click="envoyerWhatsApp" :disabled="!client || !totalGeneral || !client.tel">
          <AppIcon name="message" :size="16" /> Envoyer par WhatsApp
        </button>
        <button class="btn btn-nouveau" @click="imprimer" :disabled="!client"><AppIcon name="printer" :size="15" /> Imprimer / PDF</button>
      </div>
    </div>

    <div v-if="message" class="alert alert-vert" style="margin-bottom:16px;"><AppIcon name="check-circle" :size="16" /> {{ message }}</div>
    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>

    <div class="panel">
      <div class="panel-body">
        <div class="form-grid form-grid-2">
          <div class="form-group">
            <label>Client *</label>
            <select v-model="clientId" @change="chargerProposition">
              <option value="">— Choisir un client —</option>
              <option v-for="c in clients" :key="c.id" :value="c.id">{{ c.nom }} ({{ c.type }})</option>
            </select>
          </div>
          <div class="form-group">
            <label>Validité de l'offre (jours)</label>
            <input type="number" v-model.number="validite" min="1" max="90">
          </div>
        </div>
        <p v-if="client" style="font-size:12px;color:var(--texte-sec);margin:0;">
          <AppIcon name="pin" :size="16" /> {{ [client.quartier, client.commune].filter(Boolean).join(' - ') || client.adresse || 'Adresse non renseignée' }}
          <span v-if="client.tel"> · <AppIcon name="phone" :size="16" /> {{ client.tel }}</span>
          <span v-if="nombreCommandesClient"> · {{ nombreCommandesClient }} commande(s) historique(s)</span>
        </p>
      </div>
    </div>

    <div v-if="client" class="panel">
      <div class="panel-head">
        <h3><AppIcon name="store" :size="16" /> Produits proposés</h3>
        <span class="badge badge-bleu">{{ lignesActives.length }} ligne(s)</span>
      </div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th>Produit</th>
              <th class="text-right">Disponible</th>
              <th class="text-right" style="width:100px;">Qté</th>
              <th style="width:140px;">Type de prix</th>
              <th class="text-right">Prix unit.</th>
              <th class="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ligne in lignes" :key="ligne.produitId">
              <td>
                <strong>{{ ligne.nom }}</strong>
                <div style="font-size:11px;color:var(--texte-sec);">
                  {{ ligne.categorie }}<span v-if="ligne.ref"> · {{ ligne.ref }}</span>
                </div>
              </td>
              <td class="text-right">
                <span :style="{ color: ligne.stockDisponible <= 0 ? 'var(--rouge)' : 'var(--texte-sec)' }">
                  {{ ligne.stockDisponible }}
                </span>
              </td>
              <td class="text-right">
                <input type="number" min="0" v-model.number="ligne.qte" style="width:84px;text-align:right;padding:6px;">
              </td>
              <td>
                <select v-model="ligne.typePrix" style="padding:6px;font-size:12px;">
                  <option value="public">Prix public</option>
                  <option value="gros" :disabled="!ligne.prixGros">Prix gros</option>
                </select>
              </td>
              <td class="text-right">{{ formatMontant(prixLigne(ligne)) }}</td>
              <td class="text-right"><strong>{{ formatMontant(prixLigne(ligne) * (ligne.qte || 0)) }}</strong></td>
            </tr>
            <tr v-if="!lignes.length">
              <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:20px;">
                Aucun produit à proposer pour ce client.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="panel-body" style="display:flex;justify-content:flex-end;">
        <div style="min-width:320px;">
          <div style="display:flex;justify-content:space-between;padding:8px 10px;background:var(--gris-clair);border-radius:6px 6px 0 0;font-size:13px;">
            <span>Sous-total</span><span>{{ formatMontant(sousTotal) }} FCFA</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#FFF9C4;font-size:13px;">
            <span>Remise (FCFA)</span>
            <input type="number" min="0" v-model.number="remise" style="width:120px;text-align:right;padding:4px;">
          </div>
          <div style="display:flex;justify-content:space-between;padding:12px;background:#0D47A1;border-radius:0 0 6px 6px;color:white;font-weight:700;font-size:16px;">
            <span>TOTAL</span><span>{{ formatMontant(totalGeneral) }} FCFA</span>
          </div>
        </div>
      </div>
    </div>

    <div v-if="client" class="panel">
      <div class="panel-head"><h3><AppIcon name="receipt" :size="16" /> Aperçu du document</h3></div>
      <div class="panel-body" style="background:var(--gris-bg);">
        <div ref="zoneDocument" class="paper-doc" style="padding:28px;font-family:'Segoe UI',Arial,sans-serif;max-width:720px;margin:0 auto;background:white;color:#263238;border-radius:8px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px;padding-bottom:14px;border-bottom:3px solid #0D47A1;">
            <div style="display:flex;align-items:center;gap:12px;">
              <img :src="logo" alt="Logo" style="width:60px;height:60px;object-fit:contain;">
              <div>
                <div style="font-size:20px;font-weight:900;color:#0D47A1;">{{ entreprise.nomEntreprise || 'CHAMS ENTREPRISE GROUPS' }}</div>
                <div style="font-size:12px;color:#546E7A;">{{ entreprise.adresse || 'Abidjan, Côte d’Ivoire' }}</div>
                <div v-if="entreprise.telephone" style="font-size:12px;color:#546E7A;">Tél : {{ entreprise.telephone }}</div>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:18px;font-weight:700;color:#0D47A1;">PROPOSITION COMMERCIALE</div>
              <div style="font-size:13px;margin-top:4px;"><strong>Date :</strong> {{ formatDateCourte(new Date()) }}</div>
              <div style="font-size:13px;color:#E65100;"><strong>Valable jusqu’au :</strong> {{ formatDateCourte(dateLimite) }}</div>
            </div>
          </div>

          <div style="background:#E3F2FD;padding:12px;border-radius:8px;margin-bottom:16px;">
            <div style="font-size:11px;font-weight:700;color:#1565C0;margin-bottom:6px;text-transform:uppercase;">Destinataire</div>
            <div style="font-weight:700;">{{ client.nom }}</div>
            <div style="font-size:12px;color:#546E7A;">{{ client.type }} · {{ [client.quartier, client.commune].filter(Boolean).join(' - ') }}</div>
            <div v-if="client.tel" style="font-size:12px;color:#546E7A;">{{ client.tel }}</div>
          </div>

          <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
            <thead>
              <tr style="background:#1565C0;color:white;">
                <th style="padding:9px 10px;text-align:left;font-size:11px;">Produit</th>
                <th style="padding:9px 10px;text-align:center;font-size:11px;">Qté</th>
                <th style="padding:9px 10px;text-align:right;font-size:11px;">Prix unit.</th>
                <th style="padding:9px 10px;text-align:right;font-size:11px;">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(ligne, index) in lignesActives" :key="ligne.produitId" :style="{ background: index % 2 === 0 ? 'white' : '#F4F6F9' }">
                <td style="padding:8px 10px;font-size:12px;border-bottom:1px solid #ECEFF1;">{{ ligne.nom }}</td>
                <td style="padding:8px 10px;text-align:center;font-size:12px;border-bottom:1px solid #ECEFF1;">{{ ligne.qte }}</td>
                <td style="padding:8px 10px;text-align:right;font-size:12px;border-bottom:1px solid #ECEFF1;">{{ formatMontant(prixLigne(ligne)) }} F</td>
                <td style="padding:8px 10px;text-align:right;font-size:12px;font-weight:700;border-bottom:1px solid #ECEFF1;">{{ formatMontant(prixLigne(ligne) * ligne.qte) }} F</td>
              </tr>
            </tbody>
          </table>

          <div style="display:flex;justify-content:flex-end;">
            <div style="min-width:240px;">
              <div style="display:flex;justify-content:space-between;padding:7px 10px;background:#F4F6F9;font-size:12px;">
                <span>Sous-total</span><span>{{ formatMontant(sousTotal) }} FCFA</span>
              </div>
              <div v-if="remise > 0" style="display:flex;justify-content:space-between;padding:7px 10px;background:#FFF9C4;font-size:12px;">
                <span>Remise</span><span>- {{ formatMontant(remise) }} FCFA</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:10px;background:#0D47A1;color:white;font-weight:700;font-size:14px;border-radius:0 0 6px 6px;">
                <span>TOTAL</span><span>{{ formatMontant(totalGeneral) }} FCFA</span>
              </div>
            </div>
          </div>

          <div v-if="conditions" style="margin-top:14px;font-size:11px;color:#455A64;background:#F4F6F9;padding:10px;border-radius:6px;">
            <strong>Conditions :</strong> {{ conditions }}
          </div>

          <div style="margin-top:16px;font-size:11px;color:#90A4AE;border-top:1px solid #ECEFF1;padding-top:10px;text-align:center;">
            Proposition valable {{ validite }} jours. Prix en FCFA, TVA non applicable le cas échéant.<br>
            {{ entreprise.nomEntreprise || 'CHAMS ENTREPRISE GROUPS' }} — {{ entreprise.adresse || 'Abidjan, Côte d’Ivoire' }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import {
  formatMontant,
  formatDateCourte,
  imprimerDocument,
  urlLogoAbsolue,
} from '../../utils/documents';

const clients = ref([]);
const entreprise = ref({});
const logo = ref(urlLogoAbsolue());
const clientId = ref('');
const client = ref(null);
const lignes = ref([]);
const validite = ref(15);
const remise = ref(0);
const conditions = ref('');
const nombreCommandesClient = ref(0);
const zoneDocument = ref(null);
const message = ref('');
const erreur = ref('');
const chargement = ref(false);

const lignesActives = computed(() => lignes.value.filter((l) => Number(l.qte) > 0));
const sousTotal = computed(() =>
  lignesActives.value.reduce((s, l) => s + prixLigne(l) * Number(l.qte || 0), 0),
);
const totalGeneral = computed(() => Math.max(0, sousTotal.value - Number(remise.value || 0)));
const dateLimite = computed(() => {
  const date = new Date();
  date.setDate(date.getDate() + Number(validite.value || 0));
  return date;
});

const texteWhatsApp = computed(() => {
  if (!client.value) return '';
  const details = lignesActives.value
    .map((l) => `• ${l.qte} × ${l.nom} — ${formatMontant(prixLigne(l) * l.qte)} FCFA`)
    .join('\n');
  return `Bonjour ${(client.value.responsable || client.value.nom).split(' ')[0]} ! 👋\n\nVoici notre proposition commerciale du jour :\n\n${details}\n\n💰 Total : ${formatMontant(totalGeneral.value)} FCFA\n📅 Valable jusqu'au ${formatDateCourte(dateLimite.value)}\n\nLivraison rapide sur Abidjan. Répondez avec les quantités souhaitées.\n\n${entreprise.value.nomEntreprise || 'CHAMS ENTREPRISE GROUPS'}`;
});

onMounted(async () => {
  try {
    const { data } = await api.get('/parametres');
    entreprise.value = data;
    logo.value = urlLogoAbsolue(data.logoUrl);
  } catch {
    /* paramètres optionnels */
  }
  await chargerClients();
});

async function chargerClients() {
  try {
    const { data } = await api.get('/clients?limit=300');
    clients.value = data.data || [];
    if (clientId.value) await chargerProposition();
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les clients.';
  }
}

async function chargerProposition() {
  message.value = '';
  erreur.value = '';
  if (!clientId.value) {
    client.value = null;
    lignes.value = [];
    return;
  }
  chargement.value = true;
  try {
    const [{ data }, dashboard] = await Promise.all([
      api.get(`/rapports/proposition/${clientId.value}`),
      api.get(`/clients/${clientId.value}/dashboard`).catch(() => ({ data: null })),
    ]);
    client.value = data.client;
    remise.value = Number(data.remise || 0);
    conditions.value = data.conditions || '';
    nombreCommandesClient.value =
      dashboard.data?.nbCommandes ?? dashboard.data?.commandes?.length ?? 0;
    lignes.value = (data.lignes || []).map((ligne) => ({
      ...ligne,
      qte: ligne.stockDisponible > 0 ? 1 : 0,
      typePrix: 'public',
    }));
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de préparer la proposition.';
    client.value = null;
    lignes.value = [];
  } finally {
    chargement.value = false;
  }
}

function prixLigne(ligne) {
  if (ligne.typePrix === 'gros' && ligne.prixGros) return Number(ligne.prixGros);
  return Number(ligne.prixUnit || 0);
}

function imprimer() {
  if (!zoneDocument.value) return;
  imprimerDocument(zoneDocument.value.outerHTML, `Proposition commerciale ${client.value?.nom || ''}`);
}

async function envoyerWhatsApp() {
  if (!client.value?.tel) return;
  const tel = String(client.value.tel).replace(/\D/g, '');
  const numero = tel.startsWith('225') ? tel : `225${tel.replace(/^0/, '')}`;
  window.open(`https://wa.me/${numero}?text=${encodeURIComponent(texteWhatsApp.value)}`, '_blank', 'noopener,noreferrer');
  try {
    await api.post('/whatsapp/journal', {
      clientId: client.value.id,
      modeleId: 'proposition',
      telephone: client.value.tel,
      message: texteWhatsApp.value,
    });
    message.value = 'Proposition ouverte dans WhatsApp et enregistrée dans l’historique.';
    setTimeout(() => { message.value = ''; }, 5000);
  } catch {
    message.value = 'Proposition ouverte dans WhatsApp.';
  }
}
</script>
