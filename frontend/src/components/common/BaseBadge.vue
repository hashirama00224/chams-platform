<template>
  <span class="badge" :class="badgeClass">
    <span v-if="dot" class="badge-dot" aria-hidden="true" />
    {{ label }}
  </span>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  label: { type: String, default: '' },
  type: {
    type: String,
    default: 'neutral',
    validator: (v) =>
      [
        'success', 'danger', 'warning', 'info', 'neutral',
        'vert', 'rouge', 'or', 'bleu', 'gris',
      ].includes(v),
  },
  dot: { type: Boolean, default: false },
});

const badgeClass = computed(() => `badge-${props.type}`);
</script>

<style scoped>
.badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
</style>
