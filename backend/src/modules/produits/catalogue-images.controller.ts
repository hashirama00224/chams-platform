import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { extraireImageDataUrl } from '../../common/utils/produit-image.util';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Photos produits publiques (servies aux <img> de la boutique, sans jeton).
 * Seules les images de produits actifs du tenant sont exposées ; l'identifiant
 * du tenant et celui du produit sont des UUID.
 */
@Controller('catalogue-images')
export class CatalogueImagesController {
  constructor(private prisma: PrismaService) {}

  @Get(':tenantId/:produitId')
  @Public()
  @Throttle({ default: { limit: 1200, ttl: 60_000 } })
  async getImage(
    @Param('tenantId') tenantId: string,
    @Param('produitId') produitId: string,
    @Res() res: Response,
  ) {
    if (!UUID_RE.test(tenantId) || !UUID_RE.test(produitId)) {
      throw new NotFoundException('Image non trouvée');
    }

    const produit = await this.prisma.withTenant(tenantId, () =>
      this.prisma.produit.findFirst({
        where: { id: produitId, tenantId, actif: true },
        select: { id: true, tenantId: true, imageUrl: true, updatedAt: true },
      }),
    );
    if (!produit?.imageUrl) throw new NotFoundException('Image non trouvée');

    const image = extraireImageDataUrl(produit.imageUrl);
    if (!image) {
      // Photo hébergée ailleurs : redirection uniquement vers une URL https.
      if (/^https:\/\//i.test(produit.imageUrl)) {
        return res.redirect(302, produit.imageUrl);
      }
      throw new NotFoundException('Image non trouvée');
    }

    res.setHeader('Content-Type', image.contentType);
    res.setHeader('Content-Length', String(image.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(image.buffer);
  }
}
