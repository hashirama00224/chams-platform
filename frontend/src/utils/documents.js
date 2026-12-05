import { useToast } from '../composables/useToast';

/**
 * Ouvre une fenêtre d'impression avec un contenu HTML autonome.
 * L'utilisateur peut ensuite « Enregistrer au format PDF » depuis la boîte de dialogue.
 */
export function imprimerDocument(htmlInterne, titre = 'Document') {
  const win = window.open('', '_blank', 'width=920,height=760');
  if (!win) {
    useToast().toast({ type: 'warning', message: 'Veuillez autoriser les fenêtres pop-up pour imprimer le document.' });
    return;
  }

  const titreSecurise = String(titre).replace(/[<>&"]/g, '');

  win.document.write(`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>${titreSecurise}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 20px; color: #263238; background: #fff; }
    table { border-collapse: collapse; }
    img { max-width: 100%; }
    @media print {
      body { margin: 0; }
      .no-print { display: none !important; }
      @page { margin: 12mm; }
    }
  </style>
</head>
<body>
${htmlInterne}
<script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };<\/script>
</body>
</html>`);
  win.document.close();
}

export function formatMontant(valeur) {
  return Number(valeur || 0).toLocaleString('fr-FR');
}

export function formatDateCourte(valeur) {
  if (!valeur) return '—';
  return new Date(valeur).toLocaleDateString('fr-FR');
}

export function formatDateLongue(valeur) {
  if (!valeur) return '—';
  return new Date(valeur).toLocaleDateString('fr-FR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function echapperHtml(valeur) {
  return String(valeur ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function urlLogoAbsolue(logoUrl) {
  if (logoUrl) {
    if (/^https?:\/\//.test(logoUrl) || logoUrl.startsWith('data:')) return logoUrl;
    return `${window.location.origin}${logoUrl.startsWith('/') ? '' : '/'}${logoUrl}`;
  }
  return `${window.location.origin}/chams-logo1.jpg`;
}
