<template>
  <span class="badge" :class="badgeClass">{{ label }}</span>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  label: { type: String, default: '' },
  type: { type: String, default: 'gris', validator: (v) => ['vert', 'rouge', 'or', 'bleu', 'gris'].includes(v) },
});

const badgeClass = computed(() => `badge-${props.type}`);
</script>
