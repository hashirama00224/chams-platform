<template>
  <div
    v-if="visible"
    class="install-prompt"
    role="region"
    aria-label="Installer l'application"
  >
    <div class="install-prompt-icon" aria-hidden="true">
      <AppIcon :name="mode === 'installed' ? 'check-circle' : 'download'" :size="18" />
    </div>
    <div class="install-prompt-text">
      <strong>{{ mode === 'installed' ? 'Chams est installée' : 'Installer Chams' }}</strong>
      <span v-if="mode === 'ios'">
        Touchez <AppIcon name="external-link" :size="12" /> Partager puis
        « Sur l’écran d’accueil »
      </span>
      <span v-else-if="mode === 'manual'">
        Menu du navigateur → « Installer l’application » ou « Ajouter à l’écran d’accueil »
      </span>
      <span v-else-if="mode === 'installed'">
        L’application est déjà installée sur cet appareil.
      </span>
      <span v-else>Accès rapide depuis l’écran d’accueil, même hors ligne.</span>
    </div>
    <button
      v-if="mode === 'android'"
      type="button"
      class="btn btn-primary btn-sm install-prompt-action"
      @click="requestInstall"
    >
      Installer
    </button>
    <button
      type="button"
      class="install-prompt-close"
      aria-label="Plus tard"
      title="Plus tard"
      @click="dismissInstallPrompt"
    >
      <AppIcon name="x" :size="15" />
    </button>
  </div>
</template>

<script setup>
import AppIcon from './common/AppIcon.vue';
import { usePwaInstall } from '../composables/usePwaInstall';

const { visible, mode, requestInstall, dismissInstallPrompt } = usePwaInstall();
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
