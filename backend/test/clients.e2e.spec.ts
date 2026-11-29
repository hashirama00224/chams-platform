import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Clients (e2e)', () => {
  let app: INestApplication;
  let authToken: string;
  const tenantId = 'test-tenant-e2e';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new (require('@nestjs/common').ValidationPipe)({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /clients - should return 401 without auth', () => {
    return request(app.getHttpServer())
      .get('/api/v1/clients')
      .expect(401);
  });

  it('GET /clients - should return 400/401 with invalid token', () => {
    return request(app.getHttpServer())
      .get('/api/v1/clients')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('POST /clients - should return 401 without auth', () => {
    return request(app.getHttpServer())
      .post('/api/v1/clients')
      .send({ nom: 'Test Client', type: 'Pharmacie' })
      .expect(401);
  });
});
