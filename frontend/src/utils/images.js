/**
 * Utilitaires d'images côté client :
 * - résolution des URL d'images renvoyées par l'API (chemin relatif → API) ;
 * - validation et compression d'une photo choisie par l'administrateur
 *   avant téléversement (data URL JPEG, ≤ 600 Ko binaires ≈ 800 Ko base64).
 */

function apiBase() {
  return (import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, '');
}

/**
 * Transforme la valeur `imageUrl` d'un produit en URL affichable par un <img>.
 * - URL http(s), data URL ou blob : conservée telle quelle ;
 * - chemin relatif de l'API (/catalogue-images/...) : préfixé par l'API.
 */
export function resolveImageUrl(imageUrl) {
  const url = String(imageUrl ?? '').trim();
  if (!url) return '';
  if (/^(https?:\/\/|data:image\/|blob:)/i.test(url)) return url;
  return `${apiBase()}${url.startsWith('/') ? '' : '/'}${url}`;
}

export const IMAGE_TAILLE_MAX_OCTETS = 8 * 1024 * 1024;
export const IMAGE_TAILLE_CIBLE_OCTETS = 600_000;
const TYPES_ACCEPTES = /^image\/(jpeg|png|webp)$/i;

function chargerImage(fichier) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fichier);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Impossible de lire cette image. Essayez une autre photo (JPEG, PNG ou WebP)."));
    };
    img.src = url;
  });
}

/**
 * Compresse une photo en JPEG (redimensionnée à 1000 px max au départ) pour
 * rester sous la limite de l'API. Renvoie une data URL prête à envoyer.
 * @param {File} fichier
 * @param {{ maxDim?: number, maxBytes?: number }} [options]
 * @returns {Promise<string>}
 */
export async function compresserImage(fichier, options = {}) {
  if (!fichier) throw new Error('Aucun fichier sélectionné.');
  if (!TYPES_ACCEPTES.test(fichier.type || '')) {
    throw new Error('Format non supporté : choisissez une photo JPEG, PNG ou WebP.');
  }
  if (fichier.size > IMAGE_TAILLE_MAX_OCTETS) {
    throw new Error('Photo trop lourde (maximum 8 Mo avant compression).');
  }

  const img = await chargerImage(fichier);
  const largeurSource = img.naturalWidth || img.width;
  const hauteurSource = img.naturalHeight || img.height;
  if (!largeurSource || !hauteurSource) {
    throw new Error("Cette image semble vide ou illisible.");
  }

  const maxDimInitial = Number(options.maxDim) > 0 ? Number(options.maxDim) : 1000;
  const cible = Number(options.maxBytes) > 0 ? Number(options.maxBytes) : IMAGE_TAILLE_CIBLE_OCTETS;
  const qualites = [0.82, 0.72, 0.62, 0.52, 0.42];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error("Ce navigateur ne permet pas de compresser l'image.");

  let maxDim = maxDimInitial;
  let meilleure = '';
  for (let essai = 0; essai < 4; essai++) {
    const echelle = Math.min(1, maxDim / Math.max(largeurSource, hauteurSource));
    canvas.width = Math.max(1, Math.round(largeurSource * echelle));
    canvas.height = Math.max(1, Math.round(hauteurSource * echelle));

    // Fond blanc pour les PNG transparents (la sortie est en JPEG).
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const q of qualites) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      meilleure = dataUrl;
      // Longueur approximative des octets décodés.
      if ((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75 <= cible) {
        return dataUrl;
      }
    }
    maxDim = Math.max(480, Math.round(maxDim * 0.8));
  }
  return meilleure;
}
