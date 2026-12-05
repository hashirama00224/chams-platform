import { ref } from 'vue';

const toasts = ref([]);
let counter = 0;
const TOAST_DURATION = 4500;

function dismiss(id) {
  const index = toasts.value.findIndex((t) => t.id === id);
  if (index !== -1) toasts.value.splice(index, 1);
}

function toast({ type = 'info', message, duration = TOAST_DURATION } = {}) {
  const id = ++counter;
  toasts.value.push({ id, type, message });
  if (duration > 0) {
    setTimeout(() => dismiss(id), duration);
  }
  return id;
}

export function useToast() {
  return { toasts, toast, dismiss };
}
