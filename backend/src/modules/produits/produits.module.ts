import { Module } from '@nestjs/common';
import { ProduitsService } from './produits.service';
import { ProduitsController } from './produits.controller';
import { CatalogueImagesController } from './catalogue-images.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [ProduitsController, CatalogueImagesController],
  providers: [ProduitsService, PrismaService],
  exports: [ProduitsService],
})
export class ProduitsModule {}
