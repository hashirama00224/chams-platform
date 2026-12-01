import { Module } from '@nestjs/common';
import { ProformasService } from './proformas.service';
import { ProformasController } from './proformas.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [ProformasController],
  providers: [ProformasService, PrismaService],
  exports: [ProformasService],
})
export class ProformasModule {}
