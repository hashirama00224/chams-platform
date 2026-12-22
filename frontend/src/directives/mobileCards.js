/**
 * Directive v-mobile-cards
 * Transforme un tableau en cartes lisibles sur téléphone (<= 600px) :
 * - les en-têtes deviennent des libellés au-dessus de chaque valeur ;
 * - la première colonne sert de titre de carte ;
 * - la colonne « Actions » reste toujours visible ;
 * - les autres colonnes jugées secondaires sont masquées derrière
 *   un bouton « Plus de détails » (fournir la liste des colonnes clés
 *   en valeur de directive, ex. v-mobile-cards="['Client', 'Total']").
 * Sur desktop, rien ne change : le tableau reste un tableau classique.
 */

const MOBILE_QUERY = '(max-width: 600px)';
const ACTION_LABEL = /^(actions?|op[ée]rations?)$/;

function normalize(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function readHeaders(table) {
  const headRow = table.querySelector(':scope > thead > tr');
  if (!headRow) return [];
  return Array.from(headRow.children).map((th) => String(th.textContent || '').replace(/\s+/g, ' ').trim());
}

function toggleRow(row) {
  const expanded = row.classList.toggle('is-expanded');
  const btn = row.querySelector(':scope > td.card-more-cell .card-more-btn');
  if (btn) {
    btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    btn.textContent = expanded ? 'Réduire' : 'Plus de détails';
  }
}

function decorate(table, binding) {
  const headers = readHeaders(table);
  const essentials = Array.isArray(binding.value) ? binding.value.map(normalize) : null;

  table.classList.add('table-cards');
  const panel = table.closest('.panel');
  if (panel) panel.classList.add('panel-cards');

  table.querySelectorAll(':scope > tbody > tr').forEach((row) => {
    row.querySelectorAll(':scope > td.card-more-cell').forEach((cell) => cell.remove());

    const cells = Array.from(row.children).filter((cell) => cell.tagName === 'TD');
    const isEmptyRow =
      cells.length === 1 && Number.parseInt(cells[0].getAttribute('colspan') || '1', 10) > 1;

    if (isEmptyRow) {
      row.classList.add('row-empty');
      row.classList.remove('row-collapsible', 'is-expanded');
      cells[0].removeAttribute('data-label');
      cells[0].classList.remove('cell-title', 'cell-actions', 'cell-more');
      return;
    }

    row.classList.remove('row-empty');
    let column = 0;
    let hasHiddenCells = false;

    cells.forEach((cell) => {
      const span = Number.parseInt(cell.getAttribute('colspan') || '1', 10);
      const label = headers[column] || '';
      const norm = normalize(label);
      cell.classList.remove('cell-title', 'cell-actions', 'cell-more');

      if (span > 1) {
        cell.removeAttribute('data-label');
      } else {
        cell.setAttribute('data-label', label);
        const isTitle = column === 0;
        const isActions = ACTION_LABEL.test(norm);
        const isEssential = essentials
          ? essentials.includes(norm)
          : column >= 1 && column <= 2;

        if (isTitle) {
          cell.classList.add('cell-title');
        } else if (isActions) {
          cell.classList.add('cell-actions');
        } else if (!isEssential) {
          cell.classList.add('cell-more');
          hasHiddenCells = true;
        }
      }
      column += span;
    });

    if (hasHiddenCells) {
      row.classList.add('row-collapsible');
      const expanded = row.classList.contains('is-expanded');
      const toggleCell = document.createElement('td');
      toggleCell.className = 'card-more-cell';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'card-more-btn';
      button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      button.textContent = expanded ? 'Réduire' : 'Plus de détails';
      toggleCell.appendChild(button);
      row.appendChild(toggleCell);
    } else {
      row.classList.remove('row-collapsible', 'is-expanded');
    }
  });
}

const boundTables = new WeakSet();

export const vMobileCards = {
  mounted(el, binding) {
    decorate(el, binding);
    if (boundTables.has(el)) return;
    boundTables.add(el);
    el.addEventListener('click', (event) => {
      if (typeof window === 'undefined' || !window.matchMedia(MOBILE_QUERY).matches) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const row = target.closest('tr.row-collapsible');
      if (!row || row.closest('table') !== el) return;
      const onButton = target.closest('.card-more-btn');
      if (!onButton && target.closest('button, a, input, select, textarea, label')) return;
      if (onButton) event.stopPropagation();
      toggleRow(row);
    });
  },
  updated(el, binding) {
    decorate(el, binding);
  },
};

export default vMobileCards;
