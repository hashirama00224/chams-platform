import { Module } from '@nestjs/common';
import { LivraisonsService } from './livraisons.service';
import { LivraisonsController } from './livraisons.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  controllers: [LivraisonsController],
  providers: [LivraisonsService, PrismaService],
  exports: [LivraisonsService],
})
export class LivraisonsModule {}
