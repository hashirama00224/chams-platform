import { ref, computed } from 'vue';

const STORAGE_KEY = 'chams_pwa_install_dismissed_v1';

const deferredPrompt = ref(null);
const isInstalled = ref(false);
const isIos = ref(false);
const isInApp = ref(false);
// Navigateur iOS détecté : 'safari' | 'chrome' | 'firefox' | 'edge' | 'opera' | 'other'.
const iosBrowser = ref('other');
const visible = ref(false);
// 'android' = invite native disponible, 'ios' = mode d'emploi iPhone/iPad,
// 'manual' = menu du navigateur, 'installed' = déjà installée.
const mode = ref('android');

let initialized = false;

export function detectStandalone(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  const mm = (q) => (win.matchMedia ? win.matchMedia(q).matches : false);
  return (
    mm('(display-mode: standalone)') ||
    mm('(display-mode: minimal-ui)') ||
    win.navigator?.standalone === true
  );
}

export function detectIos(nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!nav) return false;
  const ua = nav.userAgent || '';
  const iphoneOrIpad = /iphone|ipad|ipod/i.test(ua);
  const ipadOS = nav.platform === 'MacIntel' && nav.maxTouchPoints > 1;
  return iphoneOrIpad || ipadOS;
}

// Navigateurs intégrés (WhatsApp, Facebook, Instagram…) : pas d'installation possible.
const IN_APP_RE = /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|TikTok|Snapchat|LinkedInApp|Messenger|Twitter|GSA\//i;

export function detectInApp(nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!nav) return false;
  const ua = nav.userAgent || '';
  return IN_APP_RE.test(ua) || /;\s*wv\)/i.test(ua);
}

/** Navigateur utilisé sur iOS (Safari est le plus fiable pour « Sur l'écran d'accueil »). */
export function detectIosBrowser(nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!nav) return 'other';
  const ua = nav.userAgent || '';
  if (/CriOS/i.test(ua)) return 'chrome';
  if (/FxiOS/i.test(ua)) return 'firefox';
  if (/EdgiOS/i.test(ua)) return 'edge';
  if (/OPiOS|OPT\//i.test(ua)) return 'opera';
  if (/Safari\//.test(ua) && /Version\//.test(ua)) return 'safari';
  return 'other';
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
  isInApp.value = detectInApp();
  iosBrowser.value = isIos.value ? detectIosBrowser() : 'other';
  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
  // iOS ne propose jamais d'invite native (pas de beforeinstallprompt) :
  // on affiche le guide « Partager → Sur l'écran d'accueil » dès la première visite.
  if (!isInstalled.value && !isDismissed() && isIos.value) {
    mode.value = 'ios';
    visible.value = true;
  }
}

/** Lance l'invite native si le navigateur la propose (Android / Chrome / Edge). */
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
 * Point d'entrée unique (bandeau ou menu « Installer l'application ») :
 * - invite native si disponible ;
 * - sinon affiche le guide adapté (iOS ou menu du navigateur) ;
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
    isInApp,
    iosBrowser,
    canNativeInstall: computed(() => !!deferredPrompt.value),
    requestInstall,
    dismissInstallPrompt,
  };
}
