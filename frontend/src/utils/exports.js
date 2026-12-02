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
