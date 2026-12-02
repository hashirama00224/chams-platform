import { Module } from '@nestjs/common';
import { ApprovisionnementsService } from './approvisionnements.service';
import { ApprovisionnementsController } from './approvisionnements.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [ApprovisionnementsController],
  providers: [ApprovisionnementsService, PrismaService],
  exports: [ApprovisionnementsService],
})
export class ApprovisionnementsModule {}
