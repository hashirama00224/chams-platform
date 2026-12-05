import { ref } from 'vue';

const state = ref(null);

function confirm({ message, title = 'Confirmation', danger = false } = {}) {
  const promise = new Promise((resolve) => {
    state.value = { message, title, danger, resolve };
  });
  return promise;
}

function settle(ok) {
  const s = state.value;
  if (s) s.resolve(ok);
  state.value = null;
}

export function useConfirm() {
  return { confirm, state, settle };
}
