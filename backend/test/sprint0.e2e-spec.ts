import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * Tests d'abus du Sprint 0.
 * Chaque point est ajouté ici avant son correctif (le test doit échouer).
 */
describe('Sprint 0 — sécurité et intégrité (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantAId: string;
  let tenantBId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);

    const tenantA = await prisma.tenant.findUnique({ where: { slug: 'chams-demo' } });
    const tenantB = await prisma.tenant.findUnique({ where: { slug: 'chams-tenant-b' } });
    if (!tenantA || !tenantB) throw new Error('Tenants de test manquants (seed.test.ts)');
    tenantAId = tenantA.id;
    tenantBId = tenantB.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('S0.2 — résolution du tenant côté serveur', () => {
    it('rejette un tenantId fourni dans le corps du login', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@chams.ci', password: 'Admin123!', tenantId: tenantAId });

      expect(res.status).toBe(400);
    });

    it('résout le tenant par sous-domaine et signe le JWT avec ce tenant', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('Host', 'chams-tenant-b.localhost')
        .send({ email: 'admin-b@chams.ci', password: 'AdminB123!' });

      expect(res.status).toBe(200);
      expect(res.body.user.tenantId).toBe(tenantBId);
    });

    it('refuse un sous-domaine inconnu', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('Host', 'tenant-inconnu.localhost')
        .send({ email: 'admin@chams.ci', password: 'Admin123!' });

      expect(res.status).toBe(401);
    });
  });
});
