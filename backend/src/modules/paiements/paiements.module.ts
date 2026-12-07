import { Module } from '@nestjs/common';
import { PaiementsService } from './paiements.service';
import { PaiementsController } from './paiements.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [PaiementsController],
  providers: [PaiementsService, PrismaService],
  exports: [PaiementsService],
})
export class PaiementsModule {}
