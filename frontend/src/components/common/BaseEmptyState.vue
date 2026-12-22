<template>
  <div class="empty-state" :class="{ 'empty-state-compact': compact }">
    <AppIcon v-if="icon" :name="icon" :size="compact ? 30 : 40" :stroke-width="1.4" />
    <p v-if="title" class="empty-state-title">{{ title }}</p>
    <p v-if="text" class="empty-state-text">{{ text }}</p>
    <div v-if="$slots.default" class="empty-state-action">
      <slot />
    </div>
  </div>
</template>

<script setup>
import AppIcon from './AppIcon.vue';

defineProps({
  icon: { type: String, default: 'inbox' },
  title: { type: String, default: '' },
  text: { type: String, default: '' },
  compact: { type: Boolean, default: false },
});
</script>
