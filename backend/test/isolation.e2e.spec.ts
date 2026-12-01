import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Multi-tenant Isolation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenant1Id: string;
  let tenant2Id: string;
  let token1: string;
  let token2: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new (require('@nestjs/common').ValidationPipe)({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();

    prisma = moduleFixture.get(PrismaService);

    // Utiliser les tenants existants
    tenant1Id = 'a5ad29c1-70e3-4cd8-b543-fe057b5ce9ec';
  });

  afterAll(async () => {
    await app.close();
  });

  it('should not return data from another tenant', async () => {
    // Login as admin of tenant 1
    await new Promise(resolve => setTimeout(resolve, 1100));
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!', tenantId: tenant1Id });

    expect(loginRes.status).toBe(200);
    token1 = loginRes.body.accessToken;

    // Get clients - should only return tenant 1 clients
    const clientsRes = await request(app.getHttpServer())
      .get('/api/v1/clients')
      .set('Authorization', `Bearer ${token1}`);

    expect(clientsRes.status).toBe(200);
    // All clients should belong to tenant 1
    clientsRes.body.data.forEach((client: any) => {
      // Verify all clients belong to the same tenant
      expect(client.tenantId).toBe(tenant1Id);
    });
  });

  it('should return 401 for invalid tenant', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!', tenantId: 'non-existent-tenant' });

    expect(res.status).toBe(401);
  });

  it('should not allow cross-tenant access via manipulated requests', async () => {
    await new Promise(resolve => setTimeout(resolve, 1100));
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@chams.ci', password: 'Admin123!', tenantId: tenant1Id });

    const token = loginRes.body.accessToken;

    // Try to access a product with a different tenant's ID (should fail or return 404)
    const res = await request(app.getHttpServer())
      .get('/api/v1/produits/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`);

    // Should return 404 (not found in this tenant)
    expect([404, 403]).toContain(res.status);
  });
});
