import { ref, computed } from 'vue';

const STORAGE_KEY = 'chams_pwa_install_dismissed_v1';

const deferredPrompt = ref(null);
const isInstalled = ref(false);
const isIos = ref(false);
const visible = ref(false);
// 'android' = invite native disponible, 'ios' = mode d'emploi Safari,
// 'manual' = menu du navigateur, 'installed' = déjà installée.
const mode = ref('android');

let initialized = false;

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  const mm = (q) => (window.matchMedia ? window.matchMedia(q).matches : false);
  return (
    mm('(display-mode: standalone)') ||
    mm('(display-mode: minimal-ui)') ||
    window.navigator.standalone === true
  );
}

function detectIos() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iphoneOrIpad = /iphone|ipad|ipod/i.test(ua);
  const ipadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iphoneOrIpad || ipadOS;
}

function isDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberDismissed() {
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // Stockage indisponible (navigation privée) : simple fermeture visuelle.
  }
}

function handleBeforeInstallPrompt(event) {
  event.preventDefault();
  deferredPrompt.value = event;
  if (!detectStandalone() && !isDismissed()) {
    mode.value = 'android';
    visible.value = true;
  }
}

function handleAppInstalled() {
  isInstalled.value = true;
  visible.value = false;
  deferredPrompt.value = null;
}

export function initPwaInstall() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  isInstalled.value = detectStandalone();
  isIos.value = detectIos();
  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
  if (!isInstalled.value && !isDismissed() && isIos.value) {
    mode.value = 'ios';
    visible.value = true;
  }
}

/** Lance l'invite native si le navigateur la propose. */
async function promptNativeInstall() {
  const promptEvent = deferredPrompt.value;
  if (!promptEvent) return false;
  promptEvent.prompt();
  try {
    const choice = await promptEvent.userChoice;
    if (choice && choice.outcome === 'accepted') visible.value = false;
  } catch {
    // Invite fermée : on laisse le bandeau disponible.
  }
  deferredPrompt.value = null;
  return true;
}

/**
 * Point d'entrée unique (bandeau ou menu) :
 * - invite native si disponible ;
 * - sinon affiche le mode d'emploi adapté (iOS ou menu navigateur) ;
 * - ou confirme que l'application est déjà installée.
 */
async function requestInstall() {
  if (isInstalled.value) {
    mode.value = 'installed';
    visible.value = true;
    return;
  }
  if (await promptNativeInstall()) return;
  mode.value = isIos.value ? 'ios' : 'manual';
  visible.value = true;
}

function dismissInstallPrompt() {
  visible.value = false;
  rememberDismissed();
}

export function usePwaInstall() {
  initPwaInstall();
  return {
    visible,
    mode,
    isInstalled,
    isIos,
    canNativeInstall: computed(() => !!deferredPrompt.value),
    requestInstall,
    dismissInstallPrompt,
  };
}
