import { computed, ref } from 'vue';

/**
 * Tri générique d'une liste réactive (Phase 4 — tableurs).
 * @param {import('vue').Ref} list   Ref de la liste à trier
 * @param {Object} keyMap         Map colonne -> fonction (item) => valeur de tri
 * @returns {{ sortKey: Ref, sortDir: Ref, toggleSort: Function, sorted: ComputedRef }}
 */
export function useTableSort(list, keyMap = {}) {
  const sortKey = ref(null);
  const sortDir = ref('asc');
  const keyFn = computed(() => keyMap[sortKey.value] || ((item) => item));

  const sorted = computed(() => {
    const source = list.value || [];
    if (!sortKey.value) return source;
    const dir = sortDir.value === 'asc' ? 1 : -1;
    const kf = keyFn.value;
    return [...source].sort((a, b) => {
      const va = kf(a);
      const vb = kf(b);
      if (va === null || va === undefined) return vb === null || vb === undefined ? 0 : 1;
      if (vb === null || vb === undefined) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb), 'fr', { sensitivity: 'base' }) * dir;
    });
  });

  function toggleSort(key) {
    if (sortKey.value === key) {
      sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
    } else {
      sortKey.value = key;
      sortDir.value = 'asc';
    }
  }

  return { sortKey, sortDir, toggleSort, sorted };
}
