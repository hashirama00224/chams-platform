<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="truck" :size="20" /> Feuilles de tournée</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Sélectionnez une tournée pour imprimer la feuille du livreur, ou clôturez-la après livraison.
        </p>
      </div>
      <button class="btn btn-ghost" @click="charger" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
    </div>

    <div class="stat-row" style="margin-bottom:16px;">
      <div class="stat-item"><div class="val">{{ livraisonsAffichees.length }}</div><div class="lbl">Tournées</div></div>
      <div class="stat-item"><div class="val">{{ planifiees }}</div><div class="lbl">Planifiées</div></div>
      <div class="stat-item"><div class="val">{{ terminees }}</div><div class="lbl">Terminées</div></div>
      <div class="stat-item"><div class="val">{{ formatMontant(montantTournees) }}</div><div class="lbl">Montant total (FCFA)</div></div>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;"><AppIcon name="alert-triangle" :size="16" /> {{ erreur }}</div>
    <div v-if="message" class="alert alert-vert" style="margin-bottom:16px;"><AppIcon name="check-circle" :size="16" /> {{ message }}</div>

    <div class="panel">
      <div class="panel-head">
        <h3><AppIcon name="clipboard" :size="16" /> Tournées</h3>
      </div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th>N°</th>
              <th>Date</th>
              <th>Livreur</th>
              <th class="text-right">Commandes</th>
              <th class="text-right">Total</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="livraison in sortedTournees" :key="livraison.id">
              <td><strong>{{ livraison.num }}</strong></td>
              <td>{{ formatDateCourte(livraison.date) }}</td>
              <td>{{ livraison.livreur ? `${livraison.livreur.prenom} ${livraison.livreur.nom}` : 'Non assigné' }}</td>
              <td class="text-right">{{ (livraison.cmdIds || []).length }}</td>
              <td class="text-right"><strong>{{ formatMontant(livraison.total) }} FCFA</strong></td>
              <td><span class="badge" :class="badgeStatut(livraison.statut)">{{ libelleStatut(livraison.statut) }}</span></td>
              <td class="gap-8" style="flex-wrap:wrap;">
                <button class="btn btn-view btn-sm" @click="ouvrir(livraison)"><AppIcon name="eye" :size="15" /> Feuille de tournée</button>
                <button
                  v-if="livraison.statut !== 'TERMINEE' && livraison.statut !== 'ANNULEE' && peutTerminer"
                  class="btn btn-edit btn-sm"
                  @click="terminer(livraison)"
                ><AppIcon name="check-circle" :size="16" /> Clôturer</button>
              </td>
            </tr>
            <tr v-if="!livraisonsAffichees.length && !loading">
              <td colspan="7" class="text-center" style="color:var(--texte-sec);padding:24px;">
                Aucune tournée pour l'instant. Créez une livraison depuis le menu Livraisons.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="feuille" class="panel" style="margin-top:16px;">
      <div class="panel-head">
        <h3><AppIcon name="receipt" :size="16" /> Aperçu — {{ feuille.livraison.num }}</h3>
        <div class="gap-8">
          <button class="btn btn-nouveau btn-sm" @click="imprimer"><AppIcon name="printer" :size="15" /> Imprimer / PDF</button>
        </div>
      </div>
      <div class="panel-body" style="background:var(--gris-bg);">
        <div ref="zoneDocument" class="paper-doc" style="padding:28px;font-family:'Segoe UI',Arial,sans-serif;max-width:760px;margin:0 auto;background:white;color:#263238;border-radius:8px;">
          <div class="doc-header" style="margin-bottom:18px;padding-bottom:14px;border-bottom:3px solid #0D47A1;">
            <div style="display:flex;align-items:center;gap:12px;">
              <img :src="logo" alt="Logo" style="width:60px;height:60px;object-fit:contain;">
              <div>
                <div style="font-size:20px;font-weight:900;color:#0D47A1;">{{ entreprise.nomEntreprise || 'CHAMS ENTREPRISE GROUPS' }}</div>
                <div style="font-size:12px;color:#546E7A;">{{ entreprise.adresse || 'Abidjan, Côte d’Ivoire' }}</div>
                <div v-if="entreprise.telephone" style="font-size:12px;color:#546E7A;">Tél : {{ entreprise.telephone }}</div>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:18px;font-weight:700;color:#0D47A1;">FEUILLE DE TOURNÉE</div>
              <div style="font-size:13px;margin-top:4px;"><strong>N° :</strong> {{ feuille.livraison.num }}</div>
              <div style="font-size:13px;"><strong>Date :</strong> {{ formatDateCourte(feuille.livraison.date) }}</div>
            </div>
          </div>

          <div class="doc-grid-4" style="gap:10px;margin-bottom:18px;">
            <div style="background:#E3F2FD;padding:10px;border-radius:8px;font-size:12px;">
              <div style="font-weight:700;color:#1565C0;">LIVREUR</div>
              <div>{{ feuille.livraison.livreur ? `${feuille.livraison.livreur.prenom} ${feuille.livraison.livreur.nom}` : 'Non assigné' }}</div>
            </div>
            <div style="background:#F4F6F9;padding:10px;border-radius:8px;font-size:12px;">
              <div style="font-weight:700;color:#546E7A;">COMMANDES</div>
              <div>{{ feuille.resume.nbCommandes }}</div>
            </div>
            <div style="background:#F4F6F9;padding:10px;border-radius:8px;font-size:12px;">
              <div style="font-weight:700;color:#546E7A;">COLIS</div>
              <div>{{ feuille.resume.nbColis }}</div>
            </div>
            <div style="background:#FFF9C4;padding:10px;border-radius:8px;font-size:12px;">
              <div style="font-weight:700;color:#8D6E00;">À ENCAISSER</div>
              <div style="font-weight:700;">{{ formatMontant(feuille.resume.montantAEncaisser) }} F</div>
            </div>
          </div>

          <table style="width:100%;border-collapse:collapse;">
            <thead>
              <tr style="background:#1565C0;color:white;">
                <th style="padding:9px 10px;text-align:left;font-size:11px;">#</th>
                <th style="padding:9px 10px;text-align:left;font-size:11px;">Commande</th>
                <th style="padding:9px 10px;text-align:left;font-size:11px;">Client / Adresse</th>
                <th style="padding:9px 10px;text-align:left;font-size:11px;">Téléphone</th>
                <th style="padding:9px 10px;text-align:right;font-size:11px;">À encaisser</th>
                <th style="padding:9px 10px;text-align:center;font-size:11px;">Signature</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(commande, index) in feuille.commandes" :key="commande.id" :style="{ background: index % 2 === 0 ? 'white' : '#F4F6F9' }">
                <td style="padding:8px 10px;font-size:12px;border-bottom:1px solid #ECEFF1;">{{ index + 1 }}</td>
                <td style="padding:8px 10px;font-size:12px;border-bottom:1px solid #ECEFF1;"><strong>{{ commande.num }}</strong></td>
                <td style="padding:8px 10px;font-size:12px;border-bottom:1px solid #ECEFF1;">
                  <strong>{{ commande.client?.nom || commande.clientNom }}</strong>
                  <div style="color:#546E7A;font-size:11px;">
                    {{ [commande.client?.quartier, commande.client?.commune].filter(Boolean).join(' - ') || commande.client?.adresse || '—' }}
                  </div>
                </td>
                <td style="padding:8px 10px;font-size:12px;border-bottom:1px solid #ECEFF1;">{{ commande.client?.tel || '—' }}</td>
                <td style="padding:8px 10px;font-size:12px;text-align:right;border-bottom:1px solid #ECEFF1;font-weight:700;">
                  {{ formatMontant(Math.max(0, commande.total - commande.montantPaye)) }} F
                </td>
                <td style="padding:8px 10px;border-bottom:1px solid #ECEFF1;border-left:1px dashed #B0BEC5;min-width:90px;"></td>
              </tr>
            </tbody>
          </table>

          <div class="doc-grid-2" style="gap:24px;margin-top:26px;padding-top:16px;border-top:1px solid #ECEFF1;">
            <div style="text-align:center;">
              <div style="font-size:12px;font-weight:700;color:#0D47A1;margin-bottom:40px;">Visa du livreur</div>
              <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Nom + Signature</div>
            </div>
            <div style="text-align:center;">
              <div style="font-size:12px;font-weight:700;color:#0D47A1;margin-bottom:40px;">Visa du responsable logistique</div>
              <div style="border-top:1px solid #263238;padding-top:6px;font-size:11px;color:#78909C;font-style:italic;">Nom + Signature</div>
            </div>
          </div>

          <div style="text-align:center;margin-top:18px;font-size:11px;color:#90A4AE;border-top:1px solid #ECEFF1;padding-top:10px;">
            Feuille de tournée générée le {{ formatDateCourte(feuille.genereLe) }} — {{ entreprise.nomEntreprise || 'CHAMS ENTREPRISE GROUPS' }}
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
import { useConfirm } from '../../composables/useConfirm';
import { useTableSort } from '../../composables/useTableSort';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const peutTerminer = computed(() => can(auth.user?.role, 'livraisons.terminer'));
const { confirm } = useConfirm();

const livraisons = ref([]);
const feuille = ref(null);
const entreprise = ref({});
const logo = ref(urlLogoAbsolue());
const zoneDocument = ref(null);
const loading = ref(true);
const erreur = ref('');
const message = ref('');

const utilisateur = ref(JSON.parse(localStorage.getItem('user') || 'null'));
const estLivreur = computed(() => utilisateur.value?.role === 'LIVREUR');

const livraisonsAffichees = computed(() => {
  if (!estLivreur.value) return livraisons.value;
  return livraisons.value.filter(
    (l) => !l.livreurId || l.livreurId === utilisateur.value?.id,
  );
});

const tourneeColumns = {
  num: (l) => l?.num,
  date: (l) => l?.date,
  total: (l) => l?.total,
  statut: (l) => l?.statut,
};
const { sortKey, sortDir, toggleSort, sorted: sortedTournees } = useTableSort(livraisonsAffichees, tourneeColumns);

const planifiees = computed(() => livraisonsAffichees.value.filter((l) => l.statut === 'PLANIFIEE').length);
const terminees = computed(() => livraisonsAffichees.value.filter((l) => l.statut === 'TERMINEE').length);
const montantTournees = computed(() =>
  livraisonsAffichees.value.reduce((s, l) => s + Number(l.total || 0), 0),
);

onMounted(charger);

async function charger() {
  loading.value = true;
  erreur.value = '';
  try {
    const [livraisonsRes, parametresRes] = await Promise.all([
      api.get('/livraisons?limit=100'),
      api.get('/parametres'),
    ]);
    livraisons.value = livraisonsRes.data.data || [];
    entreprise.value = parametresRes.data || {};
    logo.value = urlLogoAbsolue(entreprise.value.logoUrl);
    if (feuille.value) {
      await ouvrir(feuille.value.livraison);
    }
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger les tournées.';
  } finally {
    loading.value = false;
  }
}

async function ouvrir(livraison) {
  erreur.value = '';
  try {
    const { data } = await api.get(`/rapports/feuille-tournee/${livraison.id}`);
    feuille.value = data;
    if (data.entreprise) {
      entreprise.value = data.entreprise;
      logo.value = urlLogoAbsolue(data.entreprise.logoUrl);
    }
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de générer la feuille de tournée.';
  }
}

async function terminer(livraison) {
  const ok = await confirm({ message: `Clôturer la tournée ${livraison.num} ?\nLes commandes seront marquées comme livrées et le stock mis à jour.` });
  if (!ok) return;
  erreur.value = '';
  try {
    await api.patch(`/livraisons/${livraison.id}/terminer`);
    message.value = `Tournée ${livraison.num} clôturée.`;
    await charger();
    setTimeout(() => { message.value = ''; }, 5000);
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Erreur lors de la clôture.';
  }
}

function imprimer() {
  if (!zoneDocument.value || !feuille.value) return;
  imprimerDocument(zoneDocument.value.outerHTML, `Feuille de tournée ${feuille.value.livraison.num}`);
}

function libelleStatut(statut) {
  const map = {
    PLANIFIEE: 'Planifiée',
    EN_COURS: 'En cours',
    TERMINEE: 'Terminée',
    ANNULEE: 'Annulée',
  };
  return map[statut] || statut;
}

function badgeStatut(statut) {
  const map = {
    PLANIFIEE: 'badge-or',
    EN_COURS: 'badge-bleu',
    TERMINEE: 'badge-vert',
    ANNULEE: 'badge-rouge',
  };
  return map[statut] || 'badge-gris';
}
</script>
