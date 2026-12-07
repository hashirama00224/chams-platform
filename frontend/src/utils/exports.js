import api from '../services/api';

/**
 * Télécharge un export CSV depuis l'API et déclenche l'enregistrement local.
 */
export async function telechargerExport(entite, { debut, fin } = {}) {
  const params = {};
  if (debut) params.debut = debut;
  if (fin) params.fin = fin;

  const response = await api.get(`/exports/${entite}`, {
    params,
    responseType: 'blob',
  });

  const disposition = response.headers?.['content-disposition'] || '';
  const correspondance = /filename="?([^";]+)"?/i.exec(disposition);
  const nomFichier =
    correspondance?.[1] || `${entite}-${new Date().toISOString().slice(0, 10)}.csv`;

  const url = URL.createObjectURL(response.data);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  URL.revokeObjectURL(url);

  return nomFichier;
}

/**
 * Exporte une liste de lignes (tableau d'objets) en CSV local et déclenche le téléchargement.
 * Utilisé par les vues : exporterLignesCSV('commandes', lignes, ['id', 'clientNom', 'total', 'statut']);
 */
export function exporterLignesCSV(nomFichier, lignes = [], entetes = []) {
  const escape = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    // Neutralise les formules tableur (CSV injection) : = + - @ TAB CR
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const lignesCsv = [
    entetes.map(escape).join(','),
    ...lignes.map((l) => entetes.map((e) => escape(l?.[e])).join(',')),
  ].filter((ligne) => ligne && ligne.trim().length > 0);

  const blob = new Blob([lignesCsv.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = `${nomFichier}.csv`;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  URL.revokeObjectURL(url);
}
