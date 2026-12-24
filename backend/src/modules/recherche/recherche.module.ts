import { Module } from '@nestjs/common';
import { RechercheService } from './recherche.service';
import { RechercheController } from './recherche.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [RechercheController],
  providers: [RechercheService, PrismaService],
  exports: [RechercheService],
})
export class RechercheModule {}
