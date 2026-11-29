import { Module } from '@nestjs/common';
import { AchatsService } from './achats.service';
import { AchatsController } from './achats.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [AchatsController],
  providers: [AchatsService, PrismaService],
  exports: [AchatsService],
})
export class AchatsModule {}
