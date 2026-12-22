<template>
  <div v-if="needRefresh || offlineReady" class="pwa-update-layer" aria-live="polite">
    <div
      v-if="needRefresh"
      class="pwa-update-prompt"
      role="region"
      aria-label="Mise à jour de l’application"
    >
      <div class="pwa-update-icon" aria-hidden="true">
        <AppIcon name="refresh" :size="18" />
      </div>
      <div class="pwa-update-text">
        <strong>Nouvelle version disponible</strong>
        <span>Mettez à jour l’application pour profiter des dernières améliorations.</span>
      </div>
      <button
        type="button"
        class="btn btn-primary btn-sm pwa-update-action"
        :disabled="updating"
        @click="applyUpdate"
      >
        <AppIcon :name="updating ? 'clock' : 'download'" :size="14" />
        {{ updating ? 'Mise à jour…' : 'Mettre à jour l’application' }}
      </button>
      <button
        type="button"
        class="pwa-update-close"
        aria-label="Plus tard"
        title="Plus tard"
        @click="dismissUpdate"
      >
        <AppIcon name="x" :size="15" />
      </button>
    </div>

    <div v-else-if="offlineReady" class="pwa-offline-ready" role="status">
      <AppIcon name="check-circle" :size="16" />
      <span>Application prête à fonctionner hors ligne.</span>
    </div>
  </div>
</template>

<script setup>
import AppIcon from './common/AppIcon.vue';
import { usePwaUpdate } from '../composables/usePwaUpdate';

const { needRefresh, offlineReady, updating, applyUpdate, dismissUpdate } = usePwaUpdate();
</script>

<style scoped>
.pwa-update-layer {
  position: fixed;
  top: max(var(--sp-4), env(safe-area-inset-top, 0px));
  left: 50%;
  transform: translateX(-50%);
  z-index: 145;
  width: min(560px, calc(100vw - 24px));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.pwa-update-prompt,
.pwa-offline-ready {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border-radius: var(--r-lg);
  border: 1px solid var(--glass-border-strong);
  background: rgba(20, 28, 92, 0.95);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  box-shadow: var(--shadow-lg);
  color: var(--c-text);
}

.pwa-offline-ready {
  width: auto;
  max-width: 100%;
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--c-success-strong);
}

.pwa-update-icon {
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

.pwa-update-text {
  min-width: 0;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--fs-sm);
  line-height: 1.35;
  color: var(--c-text-muted);
}

.pwa-update-text strong {
  font-size: var(--fs-md);
  font-weight: 700;
  color: var(--c-text);
}

.pwa-update-action {
  flex: 0 0 auto;
  white-space: nowrap;
}

.pwa-update-close {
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

.pwa-update-close:hover {
  color: var(--c-text);
  background: var(--glass-hover);
}

@media (max-width: 600px) {
  .pwa-update-prompt {
    flex-wrap: wrap;
  }
  .pwa-update-text {
    flex: 1 1 160px;
  }
  .pwa-update-action {
    order: 4;
    width: 100%;
    justify-content: center;
  }
}
</style>
