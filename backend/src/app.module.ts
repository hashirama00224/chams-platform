import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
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
import { ParametresModule } from './modules/parametres/parametres.module';
import { UtilisateursModule } from './modules/utilisateurs/utilisateurs.module';
import { ProformasModule } from './modules/proformas/proformas.module';
import { RapportsModule } from './modules/rapports/rapports.module';
import { WhatsappModule } from './modules/whatsapp/whatsapp.module';
import { ApprovisionnementsModule } from './modules/approvisionnements/approvisionnements.module';
import { ExportsModule } from './modules/exports/exports.module';
import { PaiementsModule } from './modules/paiements/paiements.module';
import { ObjectifsModule } from './modules/objectifs/objectifs.module';
import { RechercheModule } from './modules/recherche/recherche.module';
import { ImportsModule } from './modules/imports/imports.module';
import { StockModule } from './modules/stock/stock.module';
import { InventairesModule } from './modules/inventaires/inventaires.module';
import { PrismaService } from './prisma/prisma.service';
import { HealthController } from './common/health.controller';
import { TenantInterceptor } from './common/interceptors/tenant.interceptor';
import { TenantGuard } from './common/guards/tenant.guard';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware';
import { AppThrottlerGuard } from './common/guards/app-throttler.guard';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: Number(process.env.THROTTLE_LIMIT) || 300,
      },
    ]),
    // Alertes automatiques quotidiennes (Chantier 3).
    ScheduleModule.forRoot(),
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
    ParametresModule,
    UtilisateursModule,
    ProformasModule,
    RapportsModule,
    WhatsappModule,
    ApprovisionnementsModule,
    ExportsModule,
    PaiementsModule,
    ObjectifsModule,
    RechercheModule,
    ImportsModule,
    StockModule,
    InventairesModule,
  ],
  controllers: [HealthController],
  providers: [
    PrismaService,
    RequestLoggerMiddleware,
    // Ordre garanti : limitation de débit, puis authentification JWT, puis vérification du tenant.
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: TenantGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TenantInterceptor,
    },
  ],
  exports: [PrismaService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
