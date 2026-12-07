<template>
  <div>
    <h2 class="section-title"><AppIcon name="target" :size="20" /> Objectif CA mensuel</h2>

    <div class="grid-2" style="margin-bottom:20px;">
      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="target" :size="16" /> Définir l'objectif mensuel</h3></div>
        <div class="panel-body">
          <div class="form-group" style="margin-bottom:14px;">
            <label>Mois concerné</label>
            <select v-model="moisSel" @change="chargerObjectif" style="width:100%;padding:9px 12px;border:1.5px solid var(--gris-bord);border-radius:7px;font-size:13px;">
              <option v-for="m in moisOptions" :key="m" :value="m">{{ formatMonth(m) }}</option>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:14px;">
            <label>Objectif CA (FCFA)</label>
            <input type="number" v-model="objCa" placeholder="Ex: 1500000" style="width:100%;" @input="previewObjectif">
          </div>
          <div class="form-group" style="margin-bottom:14px;">
            <label>Objectif nombre de commandes</label>
            <input type="number" v-model="objCmds" placeholder="Ex: 30" style="width:100%;" @input="previewObjectif">
          </div>
          <div class="form-group" style="margin-bottom:14px;">
            <label>Objectif nouveaux clients</label>
            <input type="number" v-model="objClients" placeholder="Ex: 5" style="width:100%;" @input="previewObjectif">
          </div>
          <button class="btn btn-nouveau" style="width:100%;" @click="sauvegarder"><AppIcon name="save" :size="15" /> Enregistrer l'objectif</button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head"><h3><AppIcon name="chart-bar" :size="16" /> Progression en temps réel</h3></div>
        <div class="panel-body">
          <div style="padding:14px;background:var(--bleu-clair);border-radius:8px;margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:13px;font-weight:600;"><AppIcon name="wallet" :size="16" /> CA — {{ formatMonth(moisSel) }}</span>
            </div>
            <div style="margin-top:6px;"><span style="font-size:22px;font-weight:700;color:var(--bleu-fonce);">{{ formatMoney(caRealise) }}</span><span style="font-size:13px;color:var(--texte-sec);"> / {{ objCa || '?' }} FCFA</span></div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:6px;">
              <div style="flex:1;background:#ECEFF1;border-radius:20px;height:14px;overflow:hidden;">
                <div :style="{ width: pctCa + '%', background: pctCa >= 100 ? '#2E7D32' : pctCa >= 70 ? '#F9A825' : '#1565C0', height: '100%', borderRadius: '20px' }"></div>
              </div>
              <span style="font-size:13px;font-weight:700;">{{ pctCa }}%</span>
            </div>
            <div v-if="objCa && caRealise < objCa" style="margin-top:6px;font-size:12px;color:var(--orange);"><AppIcon name="pin" :size="16" /> Il manque {{ formatMoney(objCa - caRealise) }} FCFA</div>
          </div>
          <div style="padding:14px;background:var(--gris-bg);border-radius:8px;margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;"><span style="font-size:13px;font-weight:600;"><AppIcon name="cart" :size="16" /> Commandes livrées</span></div>
            <div style="margin-top:4px;"><span style="font-size:18px;font-weight:700;color:var(--bleu-fonce);">{{ nbCmds }}</span><span style="font-size:13px;color:var(--texte-sec);"> / {{ objCmds || '?' }}</span></div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:6px;">
              <div style="flex:1;background:#ECEFF1;border-radius:20px;height:14px;overflow:hidden;">
                <div :style="{ width: pctCmds + '%', background: pctCmds >= 100 ? '#2E7D32' : pctCmds >= 70 ? '#F9A825' : '#1565C0', height: '100%', borderRadius: '20px' }"></div>
              </div>
              <span style="font-size:13px;font-weight:700;">{{ pctCmds }}%</span>
            </div>
          </div>
          <div style="padding:14px;background:var(--gris-bg);border-radius:8px;">
            <div style="display:flex;justify-content:space-between;"><span style="font-size:13px;font-weight:600;"><AppIcon name="plus-circle" :size="16" /> Nouveaux clients</span></div>
            <div style="margin-top:4px;"><span style="font-size:18px;font-weight:700;color:var(--bleu-fonce);">{{ nouveauxClients }}</span><span style="font-size:13px;color:var(--texte-sec);"> / {{ objClients || '?' }}</span></div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:6px;">
              <div style="flex:1;background:#ECEFF1;border-radius:20px;height:14px;overflow:hidden;">
                <div :style="{ width: pctClients + '%', background: pctClients >= 100 ? '#2E7D32' : pctClients >= 70 ? '#F9A825' : '#1565C0', height: '100%', borderRadius: '20px' }"></div>
              </div>
              <span style="font-size:13px;font-weight:700;">{{ pctClients }}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3><AppIcon name="calendar" :size="16" /> Historique des objectifs</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead><tr><th>Mois</th><th>Objectif CA</th><th>CA réalisé</th><th>Atteint ?</th><th>Nb commandes</th><th>Objectif cmds</th></tr></thead>
          <tbody>
            <tr v-for="(obj, mois) in objectifs" :key="mois">
              <td>{{ formatMonth(mois) }}</td>
              <td>{{ obj.ca ? formatMoney(obj.ca) + ' FCFA' : '—' }}</td>
              <td><strong>{{ formatMoney(getCaRealise(mois)) }} FCFA</strong></td>
              <td>
              <AppIcon :name="obj.ca ? (getCaRealise(mois) >= obj.ca ? 'check-circle' : 'clock') : 'minus'" :size="14" />
              {{ obj.ca ? (getCaRealise(mois) >= obj.ca ? 'Atteint' : 'Non atteint') : '—' }}
            </td>
              <td>{{ getNbCmds(mois) }}</td>
              <td>{{ obj.cmds || '—' }}</td>
            </tr>
            <tr v-if="Object.keys(objectifs).length === 0">
              <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:20px;">Aucun objectif défini</td>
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
import { useToast } from '../../composables/useToast';

const now = new Date();
const moisOptions = [];
for (let i = -3; i <= 6; i++) {
  const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
  moisOptions.push(d.toISOString().substr(0, 7));
}

const moisSel = ref(now.toISOString().substr(0, 7));
const objCa = ref('');
const objCmds = ref('');
const objClients = ref('');
const objectifs = ref({});
const realise = ref({ ca: 0, cmds: 0, clients: 0 });
const { toast } = useToast();

const caRealise = computed(() => realise.value.ca || 0);
const nbCmds = computed(() => realise.value.cmds || 0);
const nouveauxClients = computed(() => realise.value.clients || 0);
const pctCa = computed(() => objCa.value ? Math.min(100, Math.round(caRealise.value / objCa.value * 100)) : 0);
const pctCmds = computed(() => objCmds.value ? Math.min(100, Math.round(nbCmds.value / objCmds.value * 100)) : 0);
const pctClients = computed(() => objClients.value ? Math.min(100, Math.round(nouveauxClients.value / objClients.value * 100)) : 0);

onMounted(async () => {
  await Promise.all([chargerHistorique(), chargerObjectif()]);
});

function appliquerReponse(data) {
  realise.value = data.realise || { ca: 0, cmds: 0, clients: 0 };
  if (data.objectif) {
    objCa.value = data.objectif.ca;
    objCmds.value = data.objectif.cmds;
    objClients.value = data.objectif.clients;
    objectifs.value[data.mois] = {
      ...data.objectif,
      realiseCa: data.realise?.ca || 0,
      realiseCmds: data.realise?.cmds || 0,
    };
  } else {
    objCa.value = '';
    objCmds.value = '';
    objClients.value = '';
    delete objectifs.value[data.mois];
  }
}

async function chargerObjectif() {
  try {
    const { data } = await api.get(`/objectifs/${moisSel.value}`);
    appliquerReponse(data);
  } catch (err) {
    console.error(err);
  }
}

async function chargerHistorique() {
  try {
    const reponses = await Promise.all(moisOptions.map((m) => api.get(`/objectifs/${m}`)));
    const map = {};
    reponses.forEach(({ data }) => {
      if (data.objectif) {
        map[data.mois] = {
          ...data.objectif,
          realiseCa: data.realise?.ca || 0,
          realiseCmds: data.realise?.cmds || 0,
        };
      }
    });
    objectifs.value = map;
  } catch (err) {
    console.error(err);
  }
}

function previewObjectif() {}

async function sauvegarder() {
  const ca = parseFloat(objCa.value) || 0;
  const cmds = parseInt(objCmds.value) || 0;
  const clients = parseInt(objClients.value) || 0;
  if (!ca && !cmds && !clients) { toast({ type: 'warning', message: 'Définissez au moins un objectif.' }); return; }
  try {
    const { data } = await api.put(`/objectifs/${moisSel.value}`, { ca, cmds, clients });
    appliquerReponse(data);
    toast({ type: 'success', message: 'Objectif enregistré pour ' + formatMonth(moisSel.value) + '.' });
  } catch (err) {
    toast({ type: 'danger', message: err.response?.data?.message || 'Erreur lors de l’enregistrement.' });
  }
}

function getCaRealise(mois) {
  return objectifs.value[mois]?.realiseCa || 0;
}

function getNbCmds(mois) {
  return objectifs.value[mois]?.realiseCmds || 0;
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatMonth(m) {
  const months = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];
  const [y, mo] = m.split('-');
  return months[parseInt(mo) - 1] + ' ' + y;
}
</script>
