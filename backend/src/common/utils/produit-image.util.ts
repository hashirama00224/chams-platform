import { BadRequestException } from '@nestjs/common';

/** Taille maximale d'une image encodée en data URL (≈ 900 Ko de base64, ~675 Ko binaires). */
export const IMAGE_URL_MAX_LENGTH = 900_000;

const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i;
const HTTP_URL_RE = /^https:\/\/[^\s]+$/i;

/**
 * Valide et normalise la photo d'un produit :
 * - data URL d'image JPEG / PNG / WebP téléversée depuis l'admin ;
 * - URL https externe ;
 * - null / chaîne vide pour retirer la photo.
 */
export function normaliserImageProduit(valeur: unknown): string | null {
  if (valeur === null || valeur === undefined) return null;
  if (typeof valeur !== 'string') {
    throw new BadRequestException('Photo produit invalide');
  }
  const texte = valeur.trim();
  if (!texte) return null;
  if (texte.length > IMAGE_URL_MAX_LENGTH) {
    throw new BadRequestException('Photo trop volumineuse (maximum environ 650 Ko)');
  }

  if (HTTP_URL_RE.test(texte)) return texte;

  const correspondance = DATA_URL_RE.exec(texte);
  if (!correspondance) {
    throw new BadRequestException(
      'Photo invalide : téléversez une image JPEG, PNG ou WebP (ou utilisez une adresse https).',
    );
  }
  const type = correspondance[1].toLowerCase() === 'jpg' ? 'jpeg' : correspondance[1].toLowerCase();
  const base64 = correspondance[2].replace(/\s+/g, '');
  if (base64.length > IMAGE_URL_MAX_LENGTH) {
    throw new BadRequestException('Photo trop volumineuse (maximum environ 650 Ko)');
  }
  return `data:image/${type};base64,${base64}`;
}

/**
 * Prépare un produit pour l'API : la data URL de la photo n'est jamais renvoyée
 * dans les listes JSON (volume). Elle est remplacée par l'URL de l'endpoint public
 * d'image, versionnée par la date de mise à jour.
 */
export function presenterProduit<T extends Record<string, any>>(produit: T): any {
  if (!produit) return produit;
  const { imageUrl, ...reste } = produit;
  if (typeof imageUrl === 'string' && imageUrl.startsWith('data:')) {
    const version = produit.updatedAt ? new Date(produit.updatedAt).getTime() : 0;
    return {
      ...reste,
      imageUrl: `/catalogue-images/${produit.tenantId}/${produit.id}?v=${version}`,
      hasImage: true,
    };
  }
  return {
    ...reste,
    imageUrl: typeof imageUrl === 'string' && imageUrl ? imageUrl : null,
    hasImage: Boolean(imageUrl),
  };
}

/** Décode une éventuelle data URL image stockée en base. */
export function extraireImageDataUrl(
  imageUrl: string | null | undefined,
): { contentType: string; buffer: Buffer } | null {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  const correspondance = DATA_URL_RE.exec(imageUrl);
  if (!correspondance) return null;
  const type = correspondance[1].toLowerCase() === 'jpg' ? 'jpeg' : correspondance[1].toLowerCase();
  const buffer = Buffer.from(correspondance[2], 'base64');
  if (!buffer.length) return null;
  return { contentType: `image/${type}`, buffer };
}
