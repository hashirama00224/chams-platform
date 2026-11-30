<template>
  <div>
    <h2 class="section-title">📞 Relances clients</h2>
    <p style="color:var(--texte-sec);font-size:13px;margin-bottom:16px;">Clients qui n'ont pas commandé depuis un certain temps. Cliquez sur WhatsApp pour les relancer.</p>

    <div class="stat-row" style="margin-bottom:16px;">
      <div class="stat-item"><div class="val">{{ jamais.length }}</div><div class="lbl">Jamais commandé</div></div>
      <div class="stat-item"><div class="val">{{ inactifs15.length }}</div><div class="lbl">Inactifs 15+ jours</div></div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>🔴 Clients à relancer (inactifs depuis 15+ jours)</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead><tr><th>Client</th><th>Type</th><th>Dernier achat</th><th>Jours d'inactivité</th><th>CA total</th><th>Action</th></tr></thead>
          <tbody>
            <tr v-for="c in inactifs15" :key="c.id">
              <td><strong>{{ c.nom }}</strong></td>
              <td><span class="badge badge-bleu">{{ c.type }}</span></td>
              <td>{{ formatDate(c.lastPurchase) }}</td>
              <td><strong :style="{ color: c.daysSince >= 30 ? 'var(--rouge)' : 'var(--orange)' }">{{ c.daysSince }} jours</strong></td>
              <td>{{ formatMoney(c.caTotal) }} FCFA</td>
              <td>
                <a v-if="c.tel" :href="waLink(c)" target="_blank" class="btn btn-success btn-sm">💬 WhatsApp</a>
                <span v-else style="color:var(--texte-sec);font-size:12px;">Pas de contact</span>
              </td>
            </tr>
            <tr v-if="!inactifs15.length">
              <td colspan="6" class="text-center" style="color:var(--vert);padding:24px;">✅ Tous vos clients sont actifs</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>⚪ Clients jamais sollicités (aucune commande)</h3></div>
      <div class="panel-body" style="padding:0;">
        <table>
          <thead><tr><th>Client</th><th>Type</th><th>Quartier</th><th>Action</th></tr></thead>
          <tbody>
            <tr v-for="c in jamais" :key="c.id">
              <td><strong>{{ c.nom }}</strong></td>
              <td><span class="badge badge-bleu">{{ c.type }}</span></td>
              <td>{{ c.quartier || '—' }} {{ c.commune ? '- ' + c.commune : '' }}</td>
              <td>
                <a v-if="c.tel" :href="waLinkNew(c)" target="_blank" class="btn btn-success btn-sm">💬 WhatsApp</a>
                <span v-else style="color:var(--texte-sec);font-size:12px;">Pas de contact</span>
              </td>
            </tr>
            <tr v-if="!jamais.length">
              <td colspan="4" class="text-center" style="color:var(--vert);padding:24px;">✅ Tous vos clients ont déjà commandé</td>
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

const clients = ref([]);
const loading = ref(true);

const jamais = computed(() => clients.value.filter(c => !c.lastPurchase));
const inactifs15 = computed(() => {
  const today = new Date();
  return clients.value
    .filter(c => c.lastPurchase)
    .map(c => ({ ...c, daysSince: Math.floor((today - new Date(c.lastPurchase)) / (1000 * 60 * 60 * 24)) }))
    .filter(c => c.daysSince >= 15)
    .sort((a, b) => b.daysSince - a.daysSince);
});

onMounted(async () => {
  loading.value = true;
  try {
    const { data } = await api.get('/clients?limit=200');
    clients.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
});

function waLink(c) {
  const tel = (c.tel || '').replace(/[^0-9]/g, '');
  const msg = encodeURIComponent(`Bonjour ${c.nom}, ça fait un moment qu'on ne s'est pas vus ! Je passe cette semaine vous proposer le nouveau catalogue Chams Entreprise Groups, avez-vous besoin de réassort ?`);
  return `https://wa.me/${tel}?text=${msg}`;
}

function waLinkNew(c) {
  const tel = (c.tel || '').replace(/[^0-9]/g, '');
  const msg = encodeURIComponent(`Bonjour ${c.nom}, je suis de Chams Entreprise Groups, distributeur de produits hygiène et beauté à Abidjan. Je voudrais vous présenter notre catalogue, êtes-vous disponible cette semaine ?`);
  return `https://wa.me/${tel}?text=${msg}`;
}

function formatMoney(n) { return (n || 0).toLocaleString('fr-FR'); }
function formatDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR');
}
</script>
