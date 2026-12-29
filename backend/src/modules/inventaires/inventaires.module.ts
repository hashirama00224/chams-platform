import { Module } from '@nestjs/common';
import { InventairesService } from './inventaires.service';
import { InventairesController } from './inventaires.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [InventairesController],
  providers: [InventairesService, PrismaService],
  exports: [InventairesService],
})
export class InventairesModule {}
