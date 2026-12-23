import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { securityHeaders } from './common/security';

async function bootstrap() {
  // Validation des variables d'environnement obligatoires
  const requiredEnvVars = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET'];
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      console.error(`ERREUR: Variable d'environnement manquante: ${envVar}`);
      process.exit(1);
    }
  }

  if (process.env.JWT_SECRET === 'dev-secret' || process.env.JWT_SECRET === 'CHANGE_ME_IN_PRODUCTION') {
    console.warn('AVERTISSEMENT: JWT_SECRET utilise une valeur par défaut. Changez-la en production!');
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Derrière le proxy Railway : l'IP réelle du client est dans X-Forwarded-For
  // (indispensable pour que la limitation de débit compte par utilisateur).
  const instance = app.getHttpAdapter().getInstance() as any;
  if (instance?.set) instance.set('trust proxy', 1);

  // Les photos produits sont envoyées en data URL compressée (admin) : on autorise
  // un corps JSON jusqu'à 2 Mo (les autres routes restent validées par les DTO).
  app.useBodyParser('json', { limit: '2mb' });
  app.useBodyParser('urlencoded', { limit: '2mb', extended: true });

  // Cookie parser (pour les refresh tokens HttpOnly)
  app.use(cookieParser());

  // Sécurité (CSP script-src 'self' incluse)
  app.use(securityHeaders());

  // Validation globale
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // CORS : liste d'origines autorisées (séparées par des virgules).
  // Normalisation défensive : espaces et slash final retirés, car le navigateur
  // envoie l'origine sans slash final (une valeur mal collée bloque tout).
  const corsOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origine) => origine.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const allowedOrigins = corsOrigins.length ? corsOrigins : ['http://localhost:5173'];

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  // Préfixe API
  app.setGlobalPrefix('api/v1');

  // Swagger : désactivé par défaut en production (surface d'API non divulguée).
  // Pour le consulter en production, définir explicitement SWAGGER_ENABLED=true.
  // En développement il reste actif sauf SWAGGER_ENABLED=false.
  const swaggerActif =
    process.env.SWAGGER_ENABLED === 'true' ||
    (process.env.SWAGGER_ENABLED !== 'false' && process.env.NODE_ENV !== 'production');
  if (swaggerActif) {
    const config = new DocumentBuilder()
      .setTitle('Chams Entreprise Groups API')
      .setDescription("API de gestion et de distribution d'entreprise")
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Backend running on port ${port}`);
  console.log(`CORS autorisé pour : ${allowedOrigins.join(', ')}`);
  console.log(
    `Tenant par défaut : ${process.env.DEFAULT_TENANT_SLUG || process.env.DEFAULT_TENANT_ID || '(non configuré)'}`,
  );
  if (swaggerActif) console.log(`Swagger docs: http://localhost:${port}/api/docs`);
}

bootstrap();
