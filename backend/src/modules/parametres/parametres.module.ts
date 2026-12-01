import { Module } from '@nestjs/common';
import { ParametresService } from './parametres.service';
import { ParametresController } from './parametres.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [ParametresController],
  providers: [ParametresService, PrismaService],
  exports: [ParametresService],
})
export class ParametresModule {}
