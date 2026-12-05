<template>
  <button
    :type="type"
    class="btn"
    :class="[variantClass, sizeClass, { 'btn-block': block, 'is-loading': loading }]"
    :disabled="disabled || loading"
    :aria-busy="loading ? 'true' : undefined"
    @click="$emit('click', $event)"
  >
    <AppIcon v-if="icon && !loading" :name="icon" :size="size === 'sm' ? 14 : 16" />
    <slot />
  </button>
</template>

<script setup>
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';

const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (v) =>
      ['primary', 'secondary', 'success', 'danger', 'warning', 'orange', 'ghost'].includes(v),
  },
  size: { type: String, default: 'md', validator: (v) => ['sm', 'md'].includes(v) },
  type: { type: String, default: 'button' },
  icon: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  block: { type: Boolean, default: false },
});

defineEmits(['click']);

const variantClass = computed(() => {
  const map = {
    primary: 'btn-primary',
    secondary: 'btn-ghost',
    success: 'btn-success',
    danger: 'btn-danger',
    warning: 'btn-warning',
    orange: 'btn-nouveau',
    ghost: 'btn-ghost',
  };
  return map[props.variant];
});

const sizeClass = computed(() => (props.size === 'sm' ? 'btn-sm' : ''));
</script>
