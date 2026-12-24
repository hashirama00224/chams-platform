<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 class="section-title" style="margin:0;"><AppIcon name="message" :size="20" /> WhatsApp clients</h2>
        <p style="color:var(--texte-sec);font-size:13px;margin:4px 0 0;">
          Préparez un message contextualisé, puis ouvrez WhatsApp avec le texte pré-rempli.
        </p>
      </div>
      <button class="btn btn-ghost" @click="charger" :disabled="loading"><AppIcon name="refresh" :size="15" /> Actualiser</button>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="charger">Réessayer</button>
    </div>

    <div class="stat-row" style="margin-bottom:16px;">
      <div class="stat-item"><div class="val">{{ clients.length }}</div><div class="lbl">Clients actifs</div></div>
      <div class="stat-item"><div class="val">{{ joignables }}</div><div class="lbl">Avec numéro WhatsApp</div></div>
      <div class="stat-item"><div class="val">{{ clientsAvecSolde }}</div><div class="lbl">Soldes à relancer</div></div>
      <div class="stat-item"><div class="val">{{ formatMontant(totalSoldes) }}</div><div class="lbl">Encours clients (FCFA)</div></div>
    </div>

    <div class="whatsapp-layout">
      <!-- LISTE CLIENTS -->
      <div class="panel" style="margin:0;">
        <div class="panel-head"><h3><AppIcon name="users" :size="16" /> Clients</h3></div>
        <div class="panel-body" style="padding-bottom:8px;">
          <input class="search-bar" style="width:100%;" v-model="recherche" placeholder="Nom, téléphone, quartier...">
        </div>
        <div class="panel-body" style="padding:0;max-height:520px;overflow-y:auto;">
          <div
            v-for="c in clientsFiltres"
            :key="c.id"
            @click="choisirClient(c)"
            style="padding:11px 14px;border-bottom:1px solid var(--gris-bord);cursor:pointer;"
            :style="{ background: clientSelectionne?.id === c.id ? 'var(--bleu-clair)' : 'transparent' }"
          >
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <strong style="font-size:13px;">{{ c.nom }}</strong>
              <span v-if="c.solde > 0" class="badge badge-rouge" style="font-size:10px;">{{ formatMontant(c.solde) }} F</span>
            </div>
            <div style="font-size:11px;color:var(--texte-sec);margin-top:2px;">
              {{ c.type }} · {{ c.tel || 'Pas de téléphone' }}
            </div>
            <div style="font-size:11px;color:var(--texte-sec);">
              {{ c.derniereCommande ? 'Dernière cmd ' + formatDateCourte(c.derniereCommande.date) : 'Aucune commande' }}
            </div>
          </div>
          <div v-if="!clientsFiltres.length" style="padding:20px;text-align:center;color:var(--texte-sec);font-size:13px;">
            Aucun client trouvé.
          </div>
        </div>
      </div>

      <!-- COMPOSITION -->
      <div class="panel" style="margin:0;">
        <div class="panel-head">
          <h3><AppIcon name="pen" :size="16" /> Message</h3>
          <span v-if="clientSelectionne" class="badge badge-bleu">{{ clientSelectionne.nom }}</span>
        </div>
        <div class="panel-body">
          <div v-if="!clientSelectionne" style="padding:30px;text-align:center;color:var(--texte-sec);">
            Sélectionnez un client pour préparer un message.
          </div>

          <template v-else>
            <div class="form-grid form-grid-2">
              <div class="form-group">
                <label>Modèle de message</label>
                <select v-model="modeleId">
                  <option v-for="m in modeles" :key="m.id" :value="m.id">{{ m.nom }}</option>
                </select>
              </div>
              <div class="form-group">
                <label>Téléphone</label>
                <input type="text" :value="clientSelectionne.tel || '—'" readonly style="background:var(--gris-clair);">
              </div>
            </div>

            <p v-if="modeleCourant" style="font-size:12px;color:var(--texte-sec);margin:0 0 10px;">
              {{ modeleCourant.description }}
            </p>

            <div v-if="modeleId === 'confirmation'" class="form-grid form-grid-2">
              <div class="form-group"><label>Date de livraison</label><input type="date" v-model="variables.dateLivraison"></div>
              <div class="form-group"><label>Créneau horaire</label><input type="text" v-model="variables.heure" placeholder="14h - 17h"></div>
            </div>

            <div v-if="modeleId === 'promo'" class="form-grid form-grid-2">
              <div class="form-group"><label>Description de l'offre</label><input type="text" v-model="variables.description" placeholder="3 achetés = 1 offert"></div>
              <div class="form-group"><label>Fin de l'offre</label><input type="date" v-model="variables.dateFin"></div>
            </div>

            <div class="form-group" style="margin-top:6px;">
              <label>Message (modifiable)</label>
              <textarea v-model="message" rows="10" style="font-family:inherit;line-height:1.5;"></textarea>
            </div>

            <div v-if="!lien" class="alert alert-rouge" style="margin:10px 0;">
              <AppIcon name="alert-triangle" :size="16" /> Ce client n'a pas de numéro de téléphone exploitable. Ajoutez-le dans sa fiche pour envoyer via WhatsApp.
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
              <button class="btn btn-ghost" @click="copier" :disabled="!message"><AppIcon name="clipboard" :size="15" /> Copier le message</button>
              <button class="btn btn-view" @click="ouvrirWhatsApp" :disabled="!lien"><AppIcon name="message" :size="15" /> Ouvrir WhatsApp</button>
              <button class="btn btn-edit" @click="journaliser" :disabled="!message"><AppIcon name="folder" :size="15" /> Journaliser</button>
            </div>

            <div style="margin-top:18px;padding:14px;background:#ECE5DD;border-radius:12px;">
              <div style="font-size:11px;font-weight:700;color:#546E7A;margin-bottom:8px;text-transform:uppercase;">Aperçu WhatsApp</div>
              <div style="background:#DCF8C6;border-radius:10px;padding:12px 14px;max-width:420px;margin-left:auto;box-shadow:0 1px 2px rgba(0,0,0,.12);">
                <div style="white-space:pre-wrap;font-size:13px;color:#1B1B1B;line-height:1.45;">{{ message }}</div>
                <div style="text-align:right;font-size:10px;color:#667781;margin-top:6px;">{{ heureApercu }} ✓✓</div>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>

    <div v-if="retour" class="alert alert-vert" style="margin-top:16px;"><AppIcon name="check-circle" :size="16" /> {{ retour }}</div>

    <div class="panel" style="margin-top:16px;">
      <div class="panel-head"><h3><AppIcon name="folder" :size="16" /> Derniers messages préparés</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead><tr><th>Date</th><th>Client</th><th>Modèle</th><th>Extrait</th></tr></thead>
          <tbody>
            <tr v-for="log in historique" :key="log.id">
              <td>{{ formatDateCourte(log.createdAt) }}</td>
              <td>{{ log.details?.client || '—' }}</td>
              <td>{{ libelleModele(log.details?.modele) }}</td>
              <td style="font-size:12px;color:var(--texte-sec);">{{ extrait(log.details?.message) }}</td>
            </tr>
            <tr v-if="!historique.length">
              <td colspan="4" class="text-center" style="color:var(--texte-sec);padding:18px;">Aucun message journalisé pour l'instant.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import api from '../../services/api';
import { formatMontant, formatDateCourte } from '../../utils/documents';

const clients = ref([]);
const modeles = ref([]);
const historique = ref([]);
const recherche = ref('');
const clientSelectionne = ref(null);
const modeleId = ref('relance');
const variables = ref({ heure: '08h00 - 12h00', dateLivraison: '', dateFin: '', description: '' });
const message = ref('');
const lien = ref(null);
const loading = ref(false);
const retour = ref('');
const erreur = ref('');

const joignables = computed(() => clients.value.filter((c) => !!c.tel).length);
const clientsAvecSolde = computed(() => clients.value.filter((c) => c.solde > 0).length);
const totalSoldes = computed(() => clients.value.reduce((s, c) => s + Number(c.solde || 0), 0));
const modeleCourant = computed(() => modeles.value.find((m) => m.id === modeleId.value));

const clientsFiltres = computed(() => {
  const q = recherche.value.trim().toLowerCase();
  if (!q) return clients.value;
  return clients.value.filter((c) =>
    `${c.nom} ${c.tel || ''} ${c.quartier || ''} ${c.commune || ''}`.toLowerCase().includes(q),
  );
});

const heureApercu = computed(() =>
  new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
);

onMounted(async () => {
  await charger();
});

watch(
  () => [modeleId.value, JSON.stringify(variables.value)],
  () => {
    if (clientSelectionne.value) construire();
  },
);

async function charger() {
  loading.value = true;
  erreur.value = '';
  try {
    const [clientsRes, modelesRes, historiqueRes] = await Promise.all([
      api.get('/whatsapp/clients'),
      api.get('/whatsapp/modeles'),
      api.get('/whatsapp/historique?limit=12'),
    ]);
    clients.value = clientsRes.data || [];
    modeles.value = modelesRes.data || [];
    historique.value = historiqueRes.data || [];
  } catch (err) {
    erreur.value = err.response?.data?.message || 'Impossible de charger WhatsApp.';
  } finally {
    loading.value = false;
  }
}

async function choisirClient(client) {
  clientSelectionne.value = client;
  message.value = '';
  lien.value = null;
  await construire();
}

async function construire() {
  if (!clientSelectionne.value) return;
  try {
    const { data } = await api.post('/whatsapp/message', {
      clientId: clientSelectionne.value.id,
      modeleId: modeleId.value,
      variables: Object.fromEntries(
        Object.entries(variables.value).filter(([, valeur]) => valeur !== '' && valeur !== null),
      ),
    });
    message.value = data.message;
    lien.value = data.lien;
  } catch (err) {
    message.value = err.response?.data?.message || 'Impossible de générer le message.';
    lien.value = null;
  }
}

async function copier() {
  try {
    await navigator.clipboard.writeText(message.value);
    retour.value = 'Message copié dans le presse-papiers.';
  } catch {
    retour.value = 'Copie impossible — sélectionnez le texte manuellement.';
  }
  setTimeout(() => { retour.value = ''; }, 3000);
}

async function ouvrirWhatsApp() {
  if (!lien.value) return;
  // N'ouvre que des URL http(s) : bloque javascript:, data:, etc.
  let url;
  try {
    url = new URL(lien.value, window.location.origin);
  } catch {
    return;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
  window.open(url.href, '_blank', 'noopener,noreferrer');
  await journaliser();
}

async function journaliser() {
  if (!clientSelectionne.value || !message.value) return;
  try {
    await api.post('/whatsapp/journal', {
      clientId: clientSelectionne.value.id,
      modeleId: modeleId.value,
      telephone: clientSelectionne.value.tel,
      message: message.value,
    });
    retour.value = 'Message enregistré dans l’historique.';
    const { data } = await api.get('/whatsapp/historique?limit=12');
    historique.value = data || [];
    setTimeout(() => { retour.value = ''; }, 3000);
  } catch {
    retour.value = 'Impossible de journaliser le message.';
  }
}

function libelleModele(id) {
  const modele = modeles.value.find((m) => m.id === id);
  return modele?.nom || id || '—';
}

function extrait(texte) {
  const valeur = String(texte || '').replace(/\s+/g, ' ').trim();
  return valeur.length > 80 ? `${valeur.slice(0, 80)}…` : valeur || '—';
}
</script>
