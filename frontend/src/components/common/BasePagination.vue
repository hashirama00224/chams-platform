<template>
  <nav v-if="totalPages > 1" class="pagination" aria-label="Pagination">
    <span>
      {{ rangeLabel }}
    </span>
    <div class="pagination-pages">
      <button
        type="button"
        class="pagination-btn"
        :disabled="page <= 1"
        aria-label="Page précédente"
        @click="go(page - 1)"
      >
        <AppIcon name="chevron-left" :size="15" />
      </button>
      <button
        v-for="p in visiblePages"
        :key="p"
        type="button"
        class="pagination-btn"
        :class="{ 'is-active': p === page }"
        :aria-current="p === page ? 'page' : undefined"
        @click="go(p)"
      >
        {{ p }}
      </button>
      <button
        type="button"
        class="pagination-btn"
        :disabled="page >= totalPages"
        aria-label="Page suivante"
        @click="go(page + 1)"
      >
        <AppIcon name="chevron-right" :size="15" />
      </button>
    </div>
  </nav>
</template>

<script setup>
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';

const props = defineProps({
  page: { type: Number, default: 1 },
  totalPages: { type: Number, default: 1 },
  total: { type: Number, default: 0 },
  perPage: { type: Number, default: 20 },
});

const emit = defineEmits(['update:page']);

const rangeLabel = computed(() => {
  if (!props.total) return 'Aucun résultat';
  const start = (props.page - 1) * props.perPage + 1;
  const end = Math.min(props.page * props.perPage, props.total);
  return `${start}–${end} sur ${props.total}`;
});

const visiblePages = computed(() => {
  const total = props.totalPages;
  const current = props.page;
  const pages = [];
  const start = Math.max(1, Math.min(current - 2, total - 4));
  const end = Math.min(total, start + 4);
  for (let p = start; p <= end; p += 1) pages.push(p);
  return pages;
});

function go(p) {
  if (p < 1 || p > props.totalPages || p === props.page) return;
  emit('update:page', p);
}
</script>
