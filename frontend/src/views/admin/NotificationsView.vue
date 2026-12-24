<template>
  <div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <h2 class="section-title" style="margin:0;"><AppIcon name="bell" :size="20" /> Notifications</h2>
      <button v-if="peutGenerer" class="btn btn-nouveau" @click="generer" :disabled="generating">
        <AppIcon :name="generating ? 'clock' : 'refresh'" :size="15" />
        {{ generating ? 'Génération…' : 'Générer les alertes' }}
      </button>
    </div>

    <div v-if="erreur" class="alert alert-rouge" style="margin-bottom:16px;align-items:center;">
      <AppIcon name="alert-triangle" :size="16" />
      <span style="flex:1;">{{ erreur }}</span>
      <button type="button" class="btn btn-ghost btn-sm" @click="loadNotifications">Réessayer</button>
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
import { ref, computed, onMounted } from 'vue';
import api from '../../services/api';
import AppIcon from '../../components/common/AppIcon.vue';
import { useTableSort } from '../../composables/useTableSort';
import { useToast } from '../../composables/useToast';
import { useAuthStore } from '../../stores/auth';
import { can } from '../../config/permissions';

const auth = useAuthStore();
const peutGenerer = computed(() => can(auth.user?.role, 'notifications.generer'));

const notifications = ref([]);
const loading = ref(true);
const generating = ref(false);
const erreur = ref('');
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
  erreur.value = '';
  try {
    const { data } = await api.get('/notifications?limit=50');
    notifications.value = data.data || [];
  } catch (err) {
    notifications.value = [];
    erreur.value = err.response?.data?.message || 'Impossible de charger les notifications. Vérifiez votre connexion et réessayez.';
  } finally {
    loading.value = false;
  }
}

async function generer() {
  if (!peutGenerer.value || generating.value) return;
  generating.value = true;
  try {
    const { data } = await api.post('/notifications/generer');
    toast({ type: 'success', message: `${data.generated} notification(s) générée(s).` });
    await loadNotifications();
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: err.response?.data?.message || 'Erreur lors de la génération des alertes.' });
  } finally {
    generating.value = false;
  }
}

async function marquerLue(id) {
  try {
    await api.patch(`/notifications/${id}/lue`);
    await loadNotifications();
  } catch (err) {
    console.error(err);
    toast({ type: 'danger', message: err.response?.data?.message || 'Impossible de marquer la notification comme lue.' });
  }
}

function formatDateTime(d) {
  if (!d) return '—';
  const date = new Date(d);
  return date.toLocaleDateString('fr-FR') + ' ' + date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
</script>
