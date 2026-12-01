import { Module } from '@nestjs/common';
import { RapportsService } from './rapports.service';
import { RapportsController } from './rapports.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [RapportsController],
  providers: [RapportsService, PrismaService],
  exports: [RapportsService],
})
export class RapportsModule {}
