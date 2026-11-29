import { Module } from '@nestjs/common';
import { FinancesService } from './finances.service';
import { FinancesController } from './finances.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [FinancesController],
  providers: [FinancesService, PrismaService],
  exports: [FinancesService],
})
export class FinancesModule {}
