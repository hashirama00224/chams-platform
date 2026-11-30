import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { AuthModule } from './modules/auth/auth.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ProduitsModule } from './modules/produits/produits.module';
import { CommandesModule } from './modules/commandes/commandes.module';
import { FournisseursModule } from './modules/fournisseurs/fournisseurs.module';
import { AchatsModule } from './modules/achats/achats.module';
import { LivraisonsModule } from './modules/livraisons/livraisons.module';
import { TresorerieModule } from './modules/tresorerie/tresorerie.module';
import { ComptabiliteModule } from './modules/comptabilite/comptabilite.module';
import { FinancesModule } from './modules/finances/finances.module';
import { SyncModule } from './modules/sync/sync.module';
import { SuggestionsModule } from './modules/suggestions/suggestions.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PrismaService } from './prisma/prisma.service';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'dev-secret',
      signOptions: { expiresIn: '15m' },
    }),
    AuthModule,
    ClientsModule,
    ProduitsModule,
    CommandesModule,
    FournisseursModule,
    AchatsModule,
    LivraisonsModule,
    TresorerieModule,
    ComptabiliteModule,
    FinancesModule,
    SyncModule,
    SuggestionsModule,
    NotificationsModule,
  ],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class AppModule {}
