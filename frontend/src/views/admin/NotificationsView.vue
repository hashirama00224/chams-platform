<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <h2 class="section-title" style="margin:0;"><AppIcon name="bell" :size="20" /> Notifications</h2>
      <button class="btn btn-nouveau" @click="generer"><AppIcon name="refresh" :size="15" /> Générer les alertes</button>
    </div>

    <div class="panel">
      <table>
        <thead><tr><th>Date</th><th>Type</th><th>Titre</th><th>Message</th><th>Statut</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="n in sortedNotifications" :key="n.id">
            <td style="font-size:12px;">{{ formatDateTime(n.createdAt) }}</td>
            <td><span class="badge badge-bleu">{{ n.type }}</span></td>
            <td><strong>{{ n.titre }}</strong></td>
            <td style="font-size:12px;color:var(--texte-sec);">{{ n.message }}</td>
            <td><span class="badge" :class="n.lue ? 'badge-vert' : 'badge-or'">{{ n.lue ? 'Lue' : 'Non lue' }}</span></td>
            <td>
              <button v-if="!n.lue" class="btn btn-view btn-sm" @click="marquerLue(n.id)"><AppIcon name="check-circle" :size="15" /> Lue</button>
            </td>
          </tr>
          <tr v-if="loading">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Chargement des notifications...</td>
          </tr>
          <tr v-else-if="!sortedNotifications.length">
            <td colspan="6" class="text-center" style="color:var(--texte-sec);padding:24px;">Aucune notification</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../../services/api';
import { useTableSort } from '../../composables/useTableSort';
import { useToast } from '../../composables/useToast';

const notifications = ref([]);
const loading = ref(true);
const { toast } = useToast();

const notificationsColumns = {
  date: (n) => n?.createdAt,
  type: (n) => n?.type,
  titre: (n) => n?.titre,
};
const { sortKey, sortDir, toggleSort, sorted: sortedNotifications } = useTableSort(notifications, notificationsColumns);

onMounted(loadNotifications);

async function loadNotifications() {
  loading.value = true;
  try {
    const { data } = await api.get('/notifications?limit=50');
    notifications.value = data.data || [];
  } catch (err) { console.error(err); }
  finally { loading.value = false; }
}

async function generer() {
  try {
    const { data } = await api.post('/notifications/generer');
    toast({ type: 'success', message: `${data.generated} notification(s) générée(s).` });
    loadNotifications();
  } catch (err) { console.error(err); toast({ type: 'danger', message: err.response?.data?.message || 'Erreur' }); }
}

async function marquerLue(id) {
  try {
    await api.patch(`/notifications/${id}/lue`);
    loadNotifications();
  } catch (err) { console.error(err); }
}

function formatDateTime(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR') + ' ' + date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
</script>
