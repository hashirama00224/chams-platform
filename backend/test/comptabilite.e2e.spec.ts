import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaClient } from '@prisma/client';

describe('ComptabilitÃ© (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let authToken: string;
  let tenantId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = new PrismaClient({
      datasources: { db: { url: process.env.DATABASE_URL_ADMIN || process.env.DATABASE_URL } },
    });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new (require('@nestjs/common').ValidationPipe)({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();

    const tenant = await prisma.tenant.findUnique({ where: { slug: 'chams-demo' } });
    if (!tenant) throw new Error('Tenant de dÃ©monstration introuvable (slug: chams-demo)');
    tenantId = tenant.id;

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!' });
    authToken = loginRes.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('should create an accounting entry', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/comptabilite/ecritures')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        date: '2026-11-30',
        journal: 'OD',
        compte: '411',
        libelle: 'Test Ã©criture dÃ©bit',
        debit: 1000,
        credit: 0,
        reference: 'TEST-001',
      });
    expect(res.status).toBe(201);
    expect(res.body.compte).toBe('411');
    expect(Number(res.body.debit)).toBe(1000);
  });

  it('should create a balanced composite entry (debit = credit)', async () => {
    const ref = 'TEST-COMP-' + Date.now();
    // Ligne dÃ©bit
    await request(app.getHttpServer())
      .post('/api/v1/comptabilite/ecritures')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ date: '2026-11-30', journal: 'VTE', compte: '411', libelle: 'Vente test', debit: 5000, credit: 0, reference: ref });

    // Ligne crÃ©dit
    const res = await request(app.getHttpServer())
      .post('/api/v1/comptabilite/ecritures')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ date: '2026-11-30', journal: 'VTE', compte: '701', libelle: 'Vente test', debit: 0, credit: 5000, reference: ref });

    expect(res.status).toBe(201);
    expect(Number(res.body.credit)).toBe(5000);
  });

  it('should validate an entry', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/comptabilite/ecritures')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ date: '2026-11-30', journal: 'OD', compte: '512', libelle: 'Test validation', debit: 100, credit: 100, reference: 'TEST-VAL' });

    const id = createRes.body.id;
    const valRes = await request(app.getHttpServer())
      .patch(`/api/v1/comptabilite/ecritures/${id}/valider`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(valRes.status).toBe(200);
    expect(valRes.body.validee).toBe(true);
  });

  it('should return balance', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/comptabilite/balance')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('should return compte de rÃ©sultat', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/comptabilite/compte-resultat')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('totalCharges');
    expect(res.body).toHaveProperty('totalProduits');
    expect(res.body).toHaveProperty('resultat');
  });

  it('should return grand livre for a compte', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/comptabilite/grand-livre/411')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
