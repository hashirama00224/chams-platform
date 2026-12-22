<template>
  <div class="table-skeleton" role="status" aria-live="polite" :aria-label="label">
    <span class="sr-only">{{ label }}</span>
    <div v-for="r in rows" :key="r" class="skeleton-row" aria-hidden="true">
      <span
        v-for="c in cols"
        :key="c"
        class="skeleton skeleton-cell"
        :class="{ 'skeleton-cell-title': c === 1 }"
      ></span>
    </div>
  </div>
</template>

<script setup>
defineProps({
  rows: { type: Number, default: 5 },
  cols: { type: Number, default: 5 },
  label: { type: String, default: 'Chargement des données…' },
});
</script>
