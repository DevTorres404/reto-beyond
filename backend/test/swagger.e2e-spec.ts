import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupSwagger } from '../src/swagger';

describe('Swagger OpenAPI documentation (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ $queryRaw: jest.fn() })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    setupSwagger(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/docs-json returns valid OpenAPI 3 document with all 12 core endpoints and /api/sync/changes', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(response.body.openapi).toMatch(/^3\./);
    expect(response.body.info).toMatchObject({
      title: 'RutaStock API',
      version: '0.1.0',
    });
    expect(response.body.components?.securitySchemes?.bearer).toMatchObject({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    });

    const expectedEndpoints: Array<{ path: string; method: string }> = [
      { path: '/api/health', method: 'get' },
      { path: '/api/auth/login', method: 'post' },
      { path: '/api/auth/me', method: 'get' },
      { path: '/api/auth/logout', method: 'post' },
      { path: '/api/stores', method: 'get' },
      { path: '/api/stores/{id}', method: 'get' },
      { path: '/api/products', method: 'get' },
      { path: '/api/products/{id}', method: 'get' },
      { path: '/api/orders/assigned', method: 'get' },
      { path: '/api/orders/{id}', method: 'get' },
      { path: '/api/routes/current', method: 'get' },
      { path: '/api/deliveries', method: 'post' },
      { path: '/api/sync/changes', method: 'get' },
    ];

    const paths = response.body.paths as Record<string, Record<string, unknown>>;
    expect(Object.keys(paths).length).toBeGreaterThanOrEqual(13);

    for (const { path, method } of expectedEndpoints) {
      expect(paths[path]).toBeDefined();
      expect(paths[path]?.[method]).toBeDefined();
    }
  });
});
