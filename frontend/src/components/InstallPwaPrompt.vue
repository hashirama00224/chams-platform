<template>
  <div
    v-if="visible"
    class="install-prompt"
    role="region"
    aria-label="Installer l'application"
  >
    <div class="install-prompt-icon" aria-hidden="true">
      <AppIcon name="download" :size="18" />
    </div>
    <div class="install-prompt-text">
      <strong>Installer Chams</strong>
      <span v-if="mode === 'ios'">
        Touchez <AppIcon name="external-link" :size="12" /> Partager puis
        « Sur l’écran d’accueil »
      </span>
      <span v-else>Accès rapide depuis l’écran d’accueil, même hors ligne.</span>
    </div>
    <button
      v-if="mode === 'android'"
      type="button"
      class="btn btn-primary btn-sm install-prompt-action"
      @click="install"
    >
      Installer
    </button>
    <button
      type="button"
      class="install-prompt-close"
      aria-label="Plus tard"
      title="Plus tard"
      @click="dismiss"
    >
      <AppIcon name="x" :size="15" />
    </button>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import AppIcon from './common/AppIcon.vue';

const STORAGE_KEY = 'chams_pwa_install_dismissed_v1';
const visible = ref(false);
const mode = ref('android');
let deferredPrompt = null;

function isStandalone() {
  if (typeof window === 'undefined') return false;
  const mm = (q) => (window.matchMedia ? window.matchMedia(q).matches : false);
  return mm('(display-mode: standalone)') || mm('(display-mode: minimal-ui)') || window.navigator.standalone === true;
}

function isIOS() {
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

function onBeforeInstallPrompt(event) {
  event.preventDefault();
  deferredPrompt = event;
  if (!isStandalone() && !isDismissed()) {
    mode.value = 'android';
    visible.value = true;
  }
}

function onAppInstalled() {
  visible.value = false;
  deferredPrompt = null;
}

async function install() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  try {
    const choice = await deferredPrompt.userChoice;
    if (choice && choice.outcome === 'accepted') visible.value = false;
  } catch {
    // L'utilisateur a fermé l'invite native : on laisse le bandeau.
  }
  deferredPrompt = null;
}

function dismiss() {
  visible.value = false;
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // Stockage indisponible (navigation privée) : simple fermeture visuelle.
  }
}

onMounted(() => {
  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  window.addEventListener('appinstalled', onAppInstalled);
  if (isStandalone() || isDismissed()) return;
  if (isIOS()) {
    mode.value = 'ios';
    visible.value = true;
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  window.removeEventListener('appinstalled', onAppInstalled);
});
</script>

<style scoped>
.install-prompt {
  position: fixed;
  left: max(var(--sp-4), env(safe-area-inset-left, 0px));
  bottom: max(var(--sp-4), env(safe-area-inset-bottom, 0px));
  z-index: 130;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(380px, calc(100vw - 32px));
  padding: 10px 12px;
  border-radius: var(--r-lg);
  border: 1px solid var(--glass-border-strong);
  background: rgba(20, 28, 92, 0.92);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  box-shadow: var(--shadow-lg);
  color: var(--c-text);
}

.install-prompt-icon {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--r-sm);
  background: var(--c-accent-soft);
  color: var(--c-accent-2);
}

.install-prompt-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--fs-sm);
  line-height: 1.35;
  color: var(--c-text-muted);
}

.install-prompt-text strong {
  font-size: var(--fs-md);
  font-weight: 700;
  color: var(--c-text);
}

.install-prompt-text :deep(.app-icon) {
  vertical-align: -2px;
}

.install-prompt-action {
  flex: 0 0 auto;
}

.install-prompt-close {
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--c-text-muted);
  cursor: pointer;
}

.install-prompt-close:hover {
  color: var(--c-text);
  background: var(--glass-hover);
}

@media (max-width: 600px) {
  .install-prompt {
    left: max(12px, env(safe-area-inset-left, 0px));
    right: max(12px, env(safe-area-inset-right, 0px));
    bottom: max(12px, env(safe-area-inset-bottom, 0px));
    max-width: none;
  }
}

@media (max-width: 380px) {
  .install-prompt {
    flex-wrap: wrap;
  }
  .install-prompt-text {
    flex: 1 1 140px;
  }
  .install-prompt-action {
    width: 100%;
    justify-content: center;
  }
}
</style>
