import { Controller, Get, INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { RecordStatus, Role, type User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CurrentUser } from '../src/common/decorators/current-user.decorator';
import { Roles } from '../src/common/decorators/roles.decorator';
import { SanitizedLoggerService } from '../src/common/logger/sanitized-logger.service';
import type { AuthenticatedUser } from '../src/auth/interfaces/authenticated-user.interface';
import { PrismaService } from '../src/prisma/prisma.service';

@Controller('test-rbac')
class TestRbacController {
  @Get('admin-only')
  @Roles(Role.ADMINISTRADOR)
  getAdminOnly(@CurrentUser() user: AuthenticatedUser) {
    return {
      ok: true,
      userId: user.id,
      role: user.role,
    };
  }
}

describe('Auth & RBAC (e2e)', () => {
  const testJwtSecret = 'e2e-test-jwt-secret-key-at-least-32-characters';
  const rawDriverPassword = 'DriverSecretPassword2026!';
  const rawAdminPassword = 'AdminSecretPassword2026!';

  let app: INestApplication;
  let jwtService: JwtService;
  let driverUser: User;
  let adminUser: User;
  let inactiveUser: User;
  let prismaMock: {
    user: {
      findUnique: jest.Mock;
    };
    $queryRaw: jest.Mock;
  };
  let originalJwtSecret: string | undefined;
  let originalJwtExpiresIn: string | undefined;

  beforeAll(async () => {
    originalJwtSecret = process.env.JWT_SECRET;
    originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
    process.env.JWT_SECRET = testJwtSecret;
    process.env.JWT_EXPIRES_IN = '12h';

    const driverPasswordHash = await bcrypt.hash(rawDriverPassword, 10);
    const adminPasswordHash = await bcrypt.hash(rawAdminPassword, 10);
    const now = new Date('2026-01-15T10:00:00.000Z');

    driverUser = {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'carlos.mendoza@rutastock.local',
      passwordHash: driverPasswordHash,
      fullName: 'Carlos Mendoza',
      phone: '+51 987 654 321',
      role: Role.REPARTIDOR,
      status: RecordStatus.ACTIVO,
      createdAt: now,
      updatedAt: now,
    };

    adminUser = {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'admin@rutastock.local',
      passwordHash: adminPasswordHash,
      fullName: 'Laura Administrador',
      phone: '+51 900 111 222',
      role: Role.ADMINISTRADOR,
      status: RecordStatus.ACTIVO,
      createdAt: now,
      updatedAt: now,
    };

    inactiveUser = {
      id: '33333333-3333-4333-8333-333333333333',
      email: 'inactive@rutastock.local',
      passwordHash: driverPasswordHash,
      fullName: 'Usuario Inactivo',
      phone: null,
      role: Role.REPARTIDOR,
      status: RecordStatus.INACTIVO,
      createdAt: now,
      updatedAt: now,
    };
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    if (originalJwtExpiresIn === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
    }
  });

  beforeEach(async () => {
    const users = [driverUser, adminUser, inactiveUser];
    prismaMock = {
      user: {
        findUnique: jest.fn(({ where }: { where: { id?: string; email?: string } }) => {
          const found =
            users.find(
              (candidate) =>
                (where.id !== undefined && candidate.id === where.id) ||
                (where.email !== undefined && candidate.email === where.email),
            ) ?? null;
          return Promise.resolve(found);
        }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestRbacController],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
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
    await app.init();

    jwtService = moduleFixture.get(JwtService);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  describe('POST /api/auth/login', () => {
    it('returns 200 with JWT, Bearer tokenType, ISO-8601 expiresAt, and user without passwordHash', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: driverUser.email,
          password: rawDriverPassword,
        })
        .expect(200);

      expect(response.body).toEqual({
        accessToken: expect.any(String),
        tokenType: 'Bearer',
        expiresAt: expect.stringMatching(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
        ),
        user: {
          id: driverUser.id,
          email: driverUser.email,
          fullName: driverUser.fullName,
          phone: driverUser.phone,
          role: Role.REPARTIDOR,
        },
      });
      expect(response.body.user).not.toHaveProperty('passwordHash');
      expect(JSON.stringify(response.body)).not.toContain(driverUser.passwordHash);
    });

    it('returns 401 for invalid password', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: driverUser.email,
          password: 'WrongPassword123!',
        })
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        code: 'AUTH_INVALID_CREDENTIALS',
        path: '/api/auth/login',
      });
    });

    it('returns 401 for unknown email', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'nobody@rutastock.local',
          password: rawDriverPassword,
        })
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        code: 'AUTH_INVALID_CREDENTIALS',
        path: '/api/auth/login',
      });
    });

    it('returns 401 for INACTIVO user', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: inactiveUser.email,
          password: rawDriverPassword,
        })
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        code: 'AUTH_INVALID_CREDENTIALS',
        path: '/api/auth/login',
      });
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 401 when Authorization header is missing', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/auth/me')
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        code: 'AUTH_UNAUTHORIZED',
        path: '/api/auth/me',
      });
    });

    it('returns 401 when JWT is malformed', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not.a.valid-jwt')
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        code: 'AUTH_UNAUTHORIZED',
        path: '/api/auth/me',
      });
    });

    it('returns 401 when JWT is expired', async () => {
      const expiredToken = jwtService.sign(
        {
          sub: driverUser.id,
          email: driverUser.email,
          role: driverUser.role,
        },
        {
          secret: testJwtSecret,
          expiresIn: '-10s',
        },
      );

      const response = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        code: 'AUTH_UNAUTHORIZED',
        path: '/api/auth/me',
      });
    });

    it('returns 200 with authenticated user profile without passwordHash', async () => {
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: driverUser.email,
          password: rawDriverPassword,
        })
        .expect(200);

      const meResponse = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
        .expect(200);

      expect(meResponse.body).toEqual({
        id: driverUser.id,
        email: driverUser.email,
        fullName: driverUser.fullName,
        phone: driverUser.phone,
        role: Role.REPARTIDOR,
      });
      expect(meResponse.body).not.toHaveProperty('passwordHash');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('returns 200 idempotently when called multiple times with a valid JWT', async () => {
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: driverUser.email,
          password: rawDriverPassword,
        })
        .expect(200);

      const token = loginResponse.body.accessToken as string;

      const first = await request(app.getHttpServer())
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const second = await request(app.getHttpServer())
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(first.body).toEqual({ message: 'Session closed successfully' });
      expect(second.body).toEqual({ message: 'Session closed successfully' });
    });

    it('returns 401 without a valid JWT', async () => {
      await request(app.getHttpServer()).post('/api/auth/logout').expect(401);
    });
  });

  describe('RBAC RolesGuard', () => {
    it('rejects REPARTIDOR on ADMINISTRADOR-only route with 403', async () => {
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: driverUser.email,
          password: rawDriverPassword,
        })
        .expect(200);

      const response = await request(app.getHttpServer())
        .get('/api/test-rbac/admin-only')
        .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
        code: 'AUTH_FORBIDDEN_RESOURCE',
        path: '/api/test-rbac/admin-only',
      });
    });

    it('allows ADMINISTRADOR on ADMINISTRADOR-only route with 200', async () => {
      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: adminUser.email,
          password: rawAdminPassword,
        })
        .expect(200);

      const response = await request(app.getHttpServer())
        .get('/api/test-rbac/admin-only')
        .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
        .expect(200);

      expect(response.body).toEqual({
        ok: true,
        userId: adminUser.id,
        role: Role.ADMINISTRADOR,
      });
    });
  });

  describe('Zero secret leakage on 401/403 responses and logs (4.4)', () => {
    it('never exposes passwordHash, raw password, or JWT token in 401/403 responses or SanitizedLoggerService output', async () => {
      const logger = app.get(SanitizedLoggerService);
      const loggerErrorSpy = jest.spyOn(logger, 'error');
      const stderrChunks: string[] = [];
      const stdoutChunks: string[] = [];

      jest.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
        stderrChunks.push(String(chunk));
        return true;
      });
      jest.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
        stdoutChunks.push(String(chunk));
        return true;
      });

      const wrongPassword = 'SuperSecretRawPassword999!';
      const failedLogin = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: driverUser.email,
          password: wrongPassword,
        })
        .expect(401);

      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: driverUser.email,
          password: rawDriverPassword,
        })
        .expect(200);

      const validToken = loginResponse.body.accessToken as string;

      const forbiddenResponse = await request(app.getHttpServer())
        .get('/api/test-rbac/admin-only')
        .set('Authorization', `Bearer ${validToken}`)
        .expect(403);

      const expiredToken = jwtService.sign(
        {
          sub: driverUser.id,
          email: driverUser.email,
          role: driverUser.role,
        },
        {
          secret: testJwtSecret,
          expiresIn: '-10s',
        },
      );

      const expiredResponse = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      expect(loggerErrorSpy).toHaveBeenCalled();

      const combinedResponses = JSON.stringify([
        failedLogin.body,
        forbiddenResponse.body,
        expiredResponse.body,
      ]);
      const combinedLogs = [...stderrChunks, ...stdoutChunks].join('\n');

      for (const secret of [
        driverUser.passwordHash,
        wrongPassword,
        rawDriverPassword,
        validToken,
        expiredToken,
      ]) {
        expect(combinedResponses).not.toContain(secret);
        expect(combinedLogs).not.toContain(secret);
      }
    });
  });
});
