<template>
  <Teleport to="body">
    <div v-if="modelValue" class="modal-overlay show" @click.self="onBackdrop">
      <div
        ref="modalRef"
        class="modal"
        :style="{ width }"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        tabindex="-1"
      >
        <div class="modal-head">
          <h3 :id="titleId">{{ title }}</h3>
          <button type="button" class="close-btn" aria-label="Fermer" @click="close">
            <AppIcon name="x" :size="18" />
          </button>
        </div>
        <div class="modal-body">
          <slot />
        </div>
        <div v-if="$slots.footer" class="modal-foot">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import AppIcon from './AppIcon.vue';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
  width: { type: String, default: '580px' },
  closeOnBackdrop: { type: Boolean, default: true },
});

const emit = defineEmits(['update:modelValue', 'close']);

const modalRef = ref(null);
const titleId = `modal-title-${Math.random().toString(36).slice(2, 9)}`;
let previouslyFocused = null;

function close() {
  emit('update:modelValue', false);
  emit('close');
}

function onBackdrop() {
  if (props.closeOnBackdrop) close();
}

function onKeydown(event) {
  if (event.key === 'Escape') {
    event.stopPropagation();
    close();
  }
}

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      previouslyFocused = document.activeElement;
      document.addEventListener('keydown', onKeydown);
      await nextTick();
      modalRef.value?.focus();
    } else {
      document.removeEventListener('keydown', onKeydown);
      if (previouslyFocused?.focus) previouslyFocused.focus();
      previouslyFocused = null;
    }
  },
);

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
});
</script>
