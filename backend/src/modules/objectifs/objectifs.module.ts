import { Module } from '@nestjs/common';
import { ObjectifsService } from './objectifs.service';
import { ObjectifsController } from './objectifs.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [ObjectifsController],
  providers: [ObjectifsService, PrismaService],
  exports: [ObjectifsService],
})
export class ObjectifsModule {}
