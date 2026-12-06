/**
 * Accessibilité : associe programmatiquement les libellés visibles
 * (`.form-group label`) aux champs qu'ils décrivent lorsque le template
 * ne fournit ni `for`/`id` ni `aria-label`.
 *
 * Amélioration purement additive : aucun changement de comportement.
 */

let counter = 0;

function labelText(label) {
  return (label.textContent || '').replace(/\s*\*+\s*$/, '').trim();
}

export function associateLabels(root = document) {
  if (!root || !root.querySelectorAll) return;

  root.querySelectorAll('.form-group label:not([for])').forEach((label) => {
    const group = label.closest('.form-group');
    if (!group) return;

    // Un label qui englobe déjà son champ est implicitement associé.
    if (label.querySelector('input, select, textarea')) return;

    const control =
      label.nextElementSibling?.matches('input:not([type="hidden"]), select, textarea')
        ? label.nextElementSibling
        : group.querySelector('input:not([type="hidden"]), select, textarea');

    if (!control || control.id || control.getAttribute('aria-label')) return;
    if (!labelText(label)) return;

    counter += 1;
    control.id = `champ-${counter}`;
    label.setAttribute('for', control.id);
  });
}

/**
 * Observe les apparitions de formulaires (modales, vues chargées à la demande)
 * et complète l'association des libellés. Débounce via microtâche.
 */
export function watchLabels() {
  if (typeof MutationObserver === 'undefined' || !document.body) return () => {};

  let scheduled = false;
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      associateLabels();
    });
  };

  schedule();
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}
