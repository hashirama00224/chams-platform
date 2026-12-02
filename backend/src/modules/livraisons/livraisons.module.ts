import { Module } from '@nestjs/common';
import { LivraisonsService } from './livraisons.service';
import { LivraisonsController } from './livraisons.controller';
import { CommandesModule } from '../commandes/commandes.module';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  imports: [CommandesModule],
  controllers: [LivraisonsController],
  providers: [LivraisonsService, PrismaService],
  exports: [LivraisonsService],
})
export class LivraisonsModule {}
