import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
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

  const app = await NestFactory.create(AppModule);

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

  // CORS
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:5173'],
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  // Préfixe API
  app.setGlobalPrefix('api/v1');

  // Swagger (documentation API)
  const config = new DocumentBuilder()
    .setTitle('Chams Entreprise Groups API')
    .setDescription('API de gestion et de distribution d\'entreprise')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Backend running on port ${port}`);
  console.log(`Swagger docs: http://localhost:${port}/api/docs`);
}

bootstrap();
