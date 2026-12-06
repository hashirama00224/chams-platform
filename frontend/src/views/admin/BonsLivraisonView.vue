<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <select v-model="commandeSelectionnee" @change="chargerBon" aria-label="Sélectionner une commande" class="search-bar" style="min-width:320px;">
        <option value="">— Sélectionner une commande —</option>
        <option v-for="c in commandes" :key="c.id" :value="c.id">
          {{ c.num }} · {{ c.clientNom }} · {{ formatMontant(c.total) }} FCFA ({{ libelleStatut(c.statut) }})
        </option>
      </select>
      <div class="gap-8">
        <button class="btn btn-ghost" @click="chargerCommandes" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
        <button class="btn btn-nouveau" @click="imprimer" :disabled="!bon"><AppIcon name="printer" :size="15" /> Imprimer / Exporter en PDF</button>
      </div>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>

    <div v-if="loading" class="panel"><div class="panel-body text-center" style="padding:40px;color:var(--texte-sec);"><AppIcon name="clock" :size="16" /> Chargement...</div></div>

    <div v-else-if="!bon" class="panel">
      <div class="panel-body text-center" style="padding:40px;color:var(--texte-sec);">
        Sélectionnez une commande pour prévisualiser le bon de livraison.
      </div>
    </div>

    <div v-else class="panel">
      <div class="panel-head">
        <h3><AppIcon name="file-text" :size="16" /> Aperçu du bon de livraison — {{ bon.commande.num }}</h3>
        <span class="badge" :class="badgeStatut(bon.commande.statut)">{{ libelleStatut(bon.commande.statut) }}</span>
      </div>
      <div class="panel-body" style="background:var(--gris-bg);">
        <div ref="zoneDocument" class="paper-doc" style="padding:28px;font-family:'Segoe UI',Arial,sans-serif;max-width:720px;margin:0 auto;background:white;color:#263238;border-radius:8px;">
          <!-- En-tête -->
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px;padding-bottom:16px;border-bottom:3px solid #0D47A1;">
            <div style="display:flex;align-items:center;gap:12px;">
              <img :src="logo" alt="Logo" style="width:64px;height:64px;object-fit:contain;">
              <div>
                <div style="font-size:21px;font-weight:900;color:#0D47A1;letter-spacing:1px;">{{ entreprise.nomEntreprise || 'CHAMS ENTREPRISE GROUPS' }}</div>
                <div style="font-size:12px;color:#546E7A;">{{ entreprise.slogan || 'Société de distribution' }}</div>
                <div style="font-size:12px;color:#546E7A;">{{ entreprise.adresse || 'Abidjan, Côte d’Ivoire' }}</div>
                <div v-if="entreprise.telephone" style="font-size:12px;color:#546E7A;">Tél : {{ entreprise.telephone }}</div>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:18px;font-weight:700;color:#0D47A1;">BON DE LIVRAISON</div>
              <div style="font-size:13px;margin-top:4px;"><strong>N° :</strong> {{ bon.commande.num }}</div>
              <div style="font-size:13px;"><strong>Date :</strong> {{ formatDateCourte(bon.commande.date) }}</div>
              <div v-if="bon.commande.echeance" style="font-size:13px;"><strong>Échéance :</strong> {{ formatDateCourte(bon.commande.echeance) }}</div>
            </div>
          </div>

          <!-- Client & livraison -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px;">
            <div style="background:#E3F2FD;padding:14px;border-radius:8px;">
              <div style="font-size:11px;font-weight:700;color:#1565C0;margin-bottom:8px;text-transform:uppercase;">Client</div>
              <div style="font-weight:700;font-size:14px;">{{ bon.commande.client?.nom || bon.commande.clientNom }}</div>
              <div style="font-size:12px;color:#546E7A;margin-top:4px;">{{ bon.commande.client?.type || '' }}</div>
              <div style="font-size:12px;color:#546E7A;">{{ bon.commande.client?.adresse || '' }}</div>
              <div v-if="bon.commande.client?.quartier || bon.commande.client?.commune" style="font-size:12px;color:#546E7A;">
                {{ [bon.commande.client?.quartier, bon.commande.client?.commune].filter(Boolean).join(' - ') }}
              </div>
              <div style="font-size:12px;color:#546E7A;">{{ bon.commande.client?.tel || '' }}</div>
            </div>
            <div style="background:#F4F6F9;padding:14px;border-radius:8px;">
              <div style="font-size:11px;font-weight:700;color:#546E7A;margin-bottom:8px;text-transform:uppercase;">Livraison</div>
              <div style="font-size:13px;"><strong>Statut :</strong> {{ libelleStatut(bon.commande.statut) }}</div>
              <div v-if="bon.livraison" style="font-size:13px;margin-top:4px;"><strong>Tournée :</strong> {{ bon.livraison.num }}</div>
              <div v-if="bon.livraison?.livreur" style="font-size:13px;margin-top:4px;"><strong>Livreur :</strong> {{ bon.livraison.livreur.prenom }} {{ bon.livraison.livreur.nom }}</div>
              <div style="font-size:13px;margin-top:4px;"><strong>Notes :</strong> {{ bon.commande.notes || '—' }}</div>
            </div>
          </div>

          <!-- Lignes -->
          <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
            <thead>
              <tr style="background:#1565C0;color:white;">
                <th style="padding:10px 12px;text-align:left;font-size:12px;">Produit</th>
                <th style="padding:10px 12px;text-align:center;font-size:12px;">Qté</th>
                <th style="padding:10px 12px;text-align:right;font-size:12px;">Prix unit.</th>
                <th style="padding:10px 12px;text-align:right;font-size:12px;">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(l, i) in bon.commande.lignes" :key="l.id" :style="{ background: i % 2 === 0 ? 'white' : '#F4F6F9' }">
                <td style="padding:9px 12px;font-size:13px;border-bottom:1px solid #ECEFF1;">{{ l.produitNom }}</td>
                <td style="padding:9px 12px;text-align:center;font-size:13px;border-bottom:1px solid #ECEFF1;">{{ l.qte }}</td>
                <td style="padding:9px 12px;text-align:right;font-size:13px;border-bottom:1px solid #ECEFF1;">{{ formatMontant(l.prixUnit) }} FCFA</td>
                <td style="padding:9px 12px;text-align:right;font-size:13px;font-weight:700;border-bottom:1px solid #ECEFF1;">{{ formatMontant(l.qte * l.prixUnit) }} FCFA</td>
              </tr>
            </tbody>
          </table>

          <!-- Totaux -->
          <div style="display:flex;justify-content:flex-end;margin-bottom:24px;">
            <div style="min-width:250px;">
              <div style="display:flex;justify-content:space-between;padding:8px 12px;background:#F4F6F9;border-radius:6px 6px 0 0;font-size:13px;">
                <span>Sous-total</span><span>{{ formatMontant(bon.commande.subtotal) }} FCFA</span>
              </div>
              <div v-if="bon.commande.remise > 0" style="display:flex;justify-content:space-between;padding:8px 12px;background:#FFF9C4;font-size:13px;">
                <span>Remise</span><span>- {{ formatMontant(bon.commande.remise) }} FCFA</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:12px;background:#0D47A1;border-radius:0 0 6px 6px;color:white;font-weight:700;font-size:16px;">
                <span>TOTAL À PAYER</span><span>{{ formatMontant(bon.commande.total) }} FCFA</span>
              </div>
            </div>
          </div>

          <!-- Signatures -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:30px;padding-top:20px;border-top:1px solid #ECEFF1;">
            <div style="text-align:center;">
              <div style="font-size:12px;font-weight:700;color:#0D47A1;margin-bottom:48px;">Signature du LIVREUR</div>
              <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Nom + Signature</div>
            </div>
            <div style="text-align:center;">
              <div style="font-size:12px;font-weight:700;color:#0D47A1;margin-bottom:6px;">Signature du CLIENT</div>
              <div style="font-size:10px;color:#78909C;font-style:italic;margin-bottom:36px;">Bon pour réception</div>
              <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Cachet + Signature</div>
            </div>
          </div>

          <div style="text-align:center;margin-top:20px;font-size:11px;color:#90A4AE;border-top:1px solid #ECEFF1;padding-top:12px;">
            Ce bon de livraison fait foi de réception des marchandises — {{ entreprise.nomEntreprise || 'CHAMS ENTREPRISE GROUPS' }} — {{ entreprise.adresse || 'Abidjan, Côte d’Ivoire' }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';
import {
  formatMontant,
  formatDateCourte,
  imprimerDocument,
  urlLogoAbsolue,
} from '../../utils/documents';

const commandes = ref([]);
const commandeSelectionnee = ref('');
const bon = ref(null);
const entreprise = ref({});
const loading = ref(true);
const erreur = ref('');
const logo = ref(urlLogoAbsolue());
const zoneDocument = ref(null);

onMounted(async () => {
  try {
    const { data } = await api.get('/parametres');
    entreprise.value = data;
    logo.value = urlLogoAbsolue(data.logoUrl);
  } catch {
    /* paramètres optionnels */
  }
  await chargerCommandes();
});

async function chargerCommandes() {
  loading.value = true;
  erreur.value = '';
  try {
    const { data } = await api.get('/commandes?limit=300');
    commandes.value = (data.data || []).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    if (commandeSelectionnee.value) await chargerBon();
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les commandes.';
  } finally {
    loading.value = false;
  }
}

async function chargerBon() {
  if (!commandeSelectionnee.value) {
    bon.value = null;
    return;
  }
  loading.value = true;
  erreur.value = '';
  try {
    const { data } = await api.get(`/rapports/bon-livraison/${commandeSelectionnee.value}`);
    bon.value = data;
    if (data.entreprise) {
      entreprise.value = data.entreprise;
      logo.value = urlLogoAbsolue(data.entreprise.logoUrl);
    }
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de générer le bon de livraison.';
    bon.value = null;
  } finally {
    loading.value = false;
  }
}

function libelleStatut(statut) {
  const map = {
    BROUILLON: 'Brouillon',
    EN_ATTENTE_VALIDATION: 'En attente de validation',
    VALIDEE: 'Validée',
    EN_PREPARATION: 'En préparation',
    PARTIELLEMENT_DISPONIBLE: 'Partiellement disponible',
    PRETE: 'Prête',
    EXPEDIEE: 'Expédiée',
    LIVREE: 'Livrée',
    ANNULEE: 'Annulée',
  };
  return map[statut] || statut;
}

function badgeStatut(statut) {
  const map = {
    LIVREE: 'badge-vert',
    ANNULEE: 'badge-rouge',
    EXPEDIEE: 'badge-bleu',
    PRETE: 'badge-bleu',
    EN_PREPARATION: 'badge-or',
  };
  return map[statut] || 'badge-gris';
}

function imprimer() {
  if (!bon.value) return;
  const zone = zoneDocument.value;
  if (!zone) return;
  imprimerDocument(zone.outerHTML, `Bon de livraison ${bon.value.commande.num}`);
}
</script>
