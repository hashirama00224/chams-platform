import { Module } from '@nestjs/common';
import { TresorerieService } from './tresorerie.service';
import { TresorerieController } from './tresorerie.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [TresorerieController],
  providers: [TresorerieService, PrismaService],
  exports: [TresorerieService],
})
export class TresorerieModule {}
