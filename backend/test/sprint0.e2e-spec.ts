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

  describe('S0.1 — inscription stricte', () => {
    it('rejette un champ role dans le payload (forcé à CLIENT côté serveur)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `test-role-${Date.now()}@chams.ci`,
          password: 'Password123!',
          nom: 'Test',
          prenom: 'Role',
          role: 'ADMIN', // doit être rejeté
        });

      expect(res.status).toBe(400);
    });

    it('rejette tout champ inconnu dans le payload', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `test-unknown-${Date.now()}@chams.ci`,
          password: 'Password123!',
          nom: 'Test',
          prenom: 'Unknown',
          champInconnu: 'valeur',
        });

      expect(res.status).toBe(400);
    });

    it('crée un compte inactif (actif=false) avec rôle CLIENT', async () => {
      const email = `test-inactive-${Date.now()}@chams.ci`;
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email,
          password: 'Password123!',
          nom: 'Test',
          prenom: 'Inactive',
        });

      expect(res.status).toBe(201);
      expect(res.body.role).toBe('CLIENT');
      // Le compte doit être inactif
      const user = await prisma.user.findUnique({
        where: { tenantId_email: { tenantId: tenantAId, email } },
      });
      expect(user).toBeDefined();
      expect(user!.actif).toBe(false);
    });

    it('refuse la connexion si le compte est inactif (403)', async () => {
      const email = `test-login-inactive-${Date.now()}@chams.ci`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email,
          password: 'Password123!',
          nom: 'Test',
          prenom: 'LoginInactive',
        });

      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password123!' });

      expect(loginRes.status).toBe(403);
    });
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
