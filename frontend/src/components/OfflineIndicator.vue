<template>
  <div v-if="!isOnline || pendingCount > 0" class="offline-indicator">
    <div class="offline-pill" role="status" aria-live="polite">
      <AppIcon v-if="!isOnline" name="wifi-off" :size="16" />
      <AppIcon v-else-if="isSyncing" name="refresh" :size="16" class="spin" />
      <AppIcon v-else name="clock" :size="16" />
      <span v-if="!isOnline">Hors ligne</span>
      <span v-else-if="isSyncing">Synchronisation…</span>
      <span v-else>{{ pendingCount }} opération(s) en attente</span>
    </div>
  </div>
</template>

<script setup>
import { useSync } from '../composables/useSync';
import AppIcon from './common/AppIcon.vue';

const { isOnline, isSyncing, pendingCount } = useSync();
</script>

<style scoped>
.offline-indicator {
  position: fixed;
  right: var(--sp-4);
  bottom: var(--sp-4);
  z-index: var(--z-toast);
}

.offline-pill {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  padding: 9px 14px;
  border-radius: var(--r-md);
  background: var(--c-warning);
  color: var(--c-navy-900);
  font-size: var(--fs-sm);
  font-weight: 600;
  box-shadow: var(--shadow-md);
}

.spin {
  animation: chams-spin 1s linear infinite;
}

@keyframes chams-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
