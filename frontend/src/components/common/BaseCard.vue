<template>
  <div class="panel" :style="customStyle">
    <div v-if="$slots.header" class="panel-head">
      <slot name="header" />
    </div>
    <div class="panel-body" :style="bodyStyle">
      <slot />
    </div>
    <div v-if="$slots.footer" class="panel-foot" style="padding:12px 20px; border-top:1px solid var(--gris-clair);">
      <slot name="footer" />
    </div>
  </div>
</template>

<script setup>
defineProps({
  customStyle: { type: Object, default: () => ({}) },
  bodyStyle: { type: Object, default: () => ({}) },
});
</script>
