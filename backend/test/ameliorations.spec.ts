import { BadRequestException } from '@nestjs/common';
import {
  IMAGE_URL_MAX_LENGTH,
  extraireImageDataUrl,
  normaliserImageProduit,
  presenterProduit,
} from '../src/common/utils/produit-image.util';
import { dureeReservationHeures } from '../src/modules/commandes/commandes.service';

describe('Photos produits (produit-image.util)', () => {
  const base64 = Buffer.from('image-test').toString('base64');

  it('accepte et normalise une data URL JPEG, PNG ou WebP', () => {
    expect(normaliserImageProduit(`data:image/jpg;base64,${base64}`)).toBe(
      `data:image/jpeg;base64,${base64}`,
    );
    expect(normaliserImageProduit(`data:image/png;base64,${base64}`)).toBe(
      `data:image/png;base64,${base64}`,
    );
    expect(normaliserImageProduit(`data:image/webp;base64,${base64}`)).toBe(
      `data:image/webp;base64,${base64}`,
    );
  });

  it('traite null, undefined et chaîne vide comme « pas de photo »', () => {
    expect(normaliserImageProduit(null)).toBeNull();
    expect(normaliserImageProduit(undefined)).toBeNull();
    expect(normaliserImageProduit('   ')).toBeNull();
  });

  it('accepte une URL https externe et refuse http', () => {
    expect(normaliserImageProduit('https://cdn.exemple.ci/photo.jpg')).toBe(
      'https://cdn.exemple.ci/photo.jpg',
    );
    expect(() => normaliserImageProduit('http://cdn.exemple.ci/photo.jpg')).toThrow(
      BadRequestException,
    );
  });

  it('refuse les contenus invalides et les images trop volumineuses', () => {
    expect(() => normaliserImageProduit('data:text/html;base64,PGh0bWw+')).toThrow(
      BadRequestException,
    );
    expect(() => normaliserImageProduit('javascript:alert(1)')).toThrow(BadRequestException);
    expect(() => normaliserImageProduit(12345)).toThrow(BadRequestException);
    const enorme = `data:image/jpeg;base64,${'A'.repeat(IMAGE_URL_MAX_LENGTH + 1)}`;
    expect(() => normaliserImageProduit(enorme)).toThrow(BadRequestException);
  });

  it('présente un produit avec data URL sans exposer la data URL', () => {
    const date = new Date('2026-12-23T10:00:00.000Z');
    const presente = presenterProduit({
      id: 'produit-1',
      tenantId: 'tenant-1',
      nom: 'Savon',
      imageUrl: `data:image/jpeg;base64,${base64}`,
      updatedAt: date,
    });
    expect(presente.hasImage).toBe(true);
    expect(presente.imageUrl).toBe(
      `/catalogue-images/tenant-1/produit-1?v=${date.getTime()}`,
    );
    expect(String(presente.imageUrl)).not.toContain('data:');
  });

  it('présente un produit sans photo ou avec URL https', () => {
    const sans = presenterProduit({ id: 'p', tenantId: 't', imageUrl: null });
    expect(sans.hasImage).toBe(false);
    expect(sans.imageUrl).toBeNull();

    const externe = presenterProduit({
      id: 'p',
      tenantId: 't',
      imageUrl: 'https://cdn.exemple.ci/p.jpg',
    });
    expect(externe.hasImage).toBe(true);
    expect(externe.imageUrl).toBe('https://cdn.exemple.ci/p.jpg');
  });

  it('extrait le binaire et le type d’une data URL stockée', () => {
    const extraite = extraireImageDataUrl(`data:image/png;base64,${base64}`);
    expect(extraite?.contentType).toBe('image/png');
    expect(extraite?.buffer.toString()).toBe('image-test');
    expect(extraireImageDataUrl('https://cdn.exemple.ci/p.jpg')).toBeNull();
    expect(extraireImageDataUrl(null)).toBeNull();
  });
});

describe('Durée de réservation de stock (RESERVATION_HEURES)', () => {
  const initial = process.env.RESERVATION_HEURES;
  afterEach(() => {
    if (initial === undefined) delete process.env.RESERVATION_HEURES;
    else process.env.RESERVATION_HEURES = initial;
  });

  it('vaut 48 heures par défaut', () => {
    delete process.env.RESERVATION_HEURES;
    expect(dureeReservationHeures()).toBe(48);
    process.env.RESERVATION_HEURES = 'abc';
    expect(dureeReservationHeures()).toBe(48);
    process.env.RESERVATION_HEURES = '0';
    expect(dureeReservationHeures()).toBe(48);
  });

  it('borne la valeur entre 1 et 168 heures', () => {
    process.env.RESERVATION_HEURES = '12';
    expect(dureeReservationHeures()).toBe(12);
    process.env.RESERVATION_HEURES = '0.5';
    expect(dureeReservationHeures()).toBe(1);
    process.env.RESERVATION_HEURES = '-5';
    expect(dureeReservationHeures()).toBe(48);
    process.env.RESERVATION_HEURES = '500';
    expect(dureeReservationHeures()).toBe(168);
    process.env.RESERVATION_HEURES = '0.9';
    expect(dureeReservationHeures()).toBe(1);
  });
});
