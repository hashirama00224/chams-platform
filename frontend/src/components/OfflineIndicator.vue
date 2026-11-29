<template>
  <div v-if="!isOnline || pendingCount > 0" class="fixed bottom-4 right-4 z-50">
    <div class="bg-yellow-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm flex items-center gap-2">
      <span v-if="!isOnline">	Camera Hors ligne</span>
      <span v-else-if="isSyncing">🔄 Synchronisation...</span>
      <span v-else-if="pendingCount > 0">⏳ {{ pendingCount }} opération(s) en attente</span>
    </div>
  </div>
</template>

<script setup>
import { useSync } from '../composables/useSync';
const { isOnline, isSyncing, pendingCount } = useSync();
</script>
