import { Module } from '@nestjs/common';
import { ComptabiliteService } from './comptabilite.service';
import { ComptabiliteController } from './comptabilite.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [ComptabiliteController],
  providers: [ComptabiliteService, PrismaService],
  exports: [ComptabiliteService],
})
export class ComptabiliteModule {}
