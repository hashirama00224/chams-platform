import { ref, onMounted, onUnmounted } from 'vue';
import api from '../services/api';
import { db, getLastSync, setLastSync, getPendingOperations, markOperationApplied, markOperationFailed } from '../offline/db';

export function useSync() {
  const isOnline = ref(navigator.onLine);
  const isSyncing = ref(false);
  const pendingCount = ref(0);

  async function updatePendingCount() {
    const pending = await getPendingOperations();
    pendingCount.value = pending.length;
  }

  async function sync() {
    if (!navigator.onLine || isSyncing.value) return;
    isSyncing.value = true;

    try {
      // 1. Push les opérations en attente avec retry
      const pending = await getPendingOperations();
      if (pending.length > 0) {
        const maxRetries = 5;
        const backoffDelays = [0, 5000, 15000, 30000, 60000];

        for (const op of pending) {
          let success = false;
          for (let attempt = 0; attempt < maxRetries; attempt++) {
            if (attempt > 0) {
              await new Promise(resolve => setTimeout(resolve, backoffDelays[attempt]));
            }
            try {
              await api.post('/sync/push', { operations: [op] });
              await markOperationApplied(op.id);
              success = true;
              break;
            } catch (err) {
              console.error(`Tentative ${attempt + 1} échouée pour ${op.operationId}:`, err.message);
              if (attempt === maxRetries - 1) {
                await markOperationFailed(op.id);
              }
            }
          }
        }
      }

      // 2. Pull les changements depuis le serveur
      const lastSync = await getLastSync();
      try {
        const { data } = await api.get('/sync/pull', { params: { since: lastSync } });
        if (data?.data) {
          // Appliquer les changements localement
          if (data.data.clients) await db.clients.bulkPut(data.data.clients);
          if (data.data.produits) await db.produits.bulkPut(data.data.produits);
          if (data.data.commandes) await db.commandes.bulkPut(data.data.commandes);
        }
        await setLastSync(new Date().toISOString());
      } catch (err) {
        console.error('Erreur pull sync:', err);
      }

      await updatePendingCount();
    } finally {
      isSyncing.value = false;
    }
  }

  function handleOnline() {
    isOnline.value = true;
    sync();
  }

  function handleOffline() {
    isOnline.value = false;
  }

  onMounted(() => {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    updatePendingCount();
    // Sync automatique toutes les 5 minutes si en ligne
    const interval = setInterval(() => {
      if (navigator.onLine) sync();
    }, 5 * 60 * 1000);
    onUnmounted(() => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    });
  });

  return { isOnline, isSyncing, pendingCount, sync };
}
