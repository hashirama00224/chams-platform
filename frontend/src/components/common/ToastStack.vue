<template>
  <div class="toast-stack" aria-live="polite">
    <div v-for="t in toasts" :key="t.id" class="toast" :class="`toast-${t.type}`" role="status">
      <p>{{ t.message }}</p>
      <button type="button" class="toast-close" :aria-label="'Fermer'" @click="dismiss(t.id)">×</button>
    </div>
  </div>
</template>

<script setup>
import { useToast } from '../../composables/useToast';

const { toasts, dismiss } = useToast();
</script>

<style scoped>
.toast-close {
  background: none;
  border: 0;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
}
</style>
