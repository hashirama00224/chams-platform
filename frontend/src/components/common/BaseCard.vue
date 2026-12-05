<template>
  <section class="panel" :style="customStyle">
    <div v-if="title || $slots.header" class="panel-head">
      <h3 v-if="title">
        <AppIcon v-if="icon" :name="icon" :size="16" />
        {{ title }}
      </h3>
      <slot name="header" />
      <slot name="actions" />
    </div>
    <div class="panel-body" :style="bodyStyle">
      <slot />
    </div>
    <div v-if="$slots.footer" class="panel-foot">
      <slot name="footer" />
    </div>
  </section>
</template>

<script setup>
import AppIcon from './AppIcon.vue';

defineProps({
  title: { type: String, default: '' },
  icon: { type: String, default: '' },
  customStyle: { type: Object, default: () => ({}) },
  bodyStyle: { type: Object, default: () => ({}) },
});
</script>
