import { ref } from 'vue';
import { registerSW } from 'virtual:pwa-register';

const needRefresh = ref(false);
const offlineReady = ref(false);
const updating = ref(false);

let initialized = false;
let updateServiceWorker = null;
let offlineTimer = null;

function initPwaUpdate() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  if (!('serviceWorker' in navigator)) return;

  updateServiceWorker = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh.value = true;
    },
    onOfflineReady() {
      offlineReady.value = true;
      if (offlineTimer) clearTimeout(offlineTimer);
      offlineTimer = setTimeout(() => {
        offlineReady.value = false;
      }, 6000);
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Vérification périodique (toutes les heures) + au retour sur l'application
      setInterval(() => {
        registration.update().catch(() => {});
      }, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          registration.update().catch(() => {});
        }
      });
    },
  });
}

/** Active la nouvelle version du service worker puis recharge l'application. */
async function applyUpdate() {
  if (updating.value) return;
  updating.value = true;
  try {
    if (updateServiceWorker) {
      await updateServiceWorker(true);
    } else {
      window.location.reload();
    }
  } catch {
    updating.value = false;
    window.location.reload();
  }
}

function dismissUpdate() {
  needRefresh.value = false;
}

export function usePwaUpdate() {
  initPwaUpdate();
  return {
    needRefresh,
    offlineReady,
    updating,
    applyUpdate,
    dismissUpdate,
  };
}
