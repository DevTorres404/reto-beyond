import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import {
  DeliveryResult,
  OrderStatus,
  Prisma,
  RecordStatus,
  Role,
  VisitStatus,
  type User,
} from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { SanitizedLoggerService } from '../src/common/logger/sanitized-logger.service';
import { PrismaService } from '../src/prisma/prisma.service';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

interface MockOrder {
  id: string;
  orderNumber: string;
  storeId: string;
  assignedDriverId: string;
  scheduledDate: Date;
  status: OrderStatus;
  totalAmount: Prisma.Decimal;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockRouteStop {
  id: string;
  routeId: string;
  storeId: string;
  orderId: string | null;
  stopOrder: number;
  visitStatus: VisitStatus;
  visitNotes: string | null;
  visitedAt: Date | null;
  updatedAt: Date;
  route: { driverId: string };
}

interface MockDelivery {
  id: string;
  idempotencyKey: string;
  orderId: string;
  routeStopId: string | null;
  driverId: string;
  result: DeliveryResult;
  recipientName: string | null;
  notes: string | null;
  recordedAt: Date;
  confirmedAt: Date;
}

describe('Deliveries (e2e)', () => {
  const testJwtSecret = 'e2e-deliveries-jwt-secret-key-at-least-32-chars';

  let app: INestApplication;
  let jwtService: JwtService;
  let logger: SanitizedLoggerService;
  let originalJwtSecret: string | undefined;
  let originalJwtExpiresIn: string | undefined;

  const now = new Date('2026-03-10T14:30:00.000Z');
  const routeDate = new Date('2026-03-10T00:00:00.000Z');

  const driverA: User = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'carlos.mendoza@rutastock.local',
    passwordHash: '$2a$10$hashdrivera',
    fullName: 'Carlos Mendoza',
    phone: '+51 987 654 321',
    role: Role.REPARTIDOR,
    status: RecordStatus.ACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const driverB: User = {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'elena.vasquez@rutastock.local',
    passwordHash: '$2a$10$hashdriverb',
    fullName: 'Elena Vasquez',
    phone: '+51 987 111 222',
    role: Role.REPARTIDOR,
    status: RecordStatus.ACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const adminUser: User = {
    id: '33333333-3333-4333-8333-333333333333',
    email: 'admin@rutastock.local',
    passwordHash: '$2a$10$hashadmin',
    fullName: 'Laura Admin',
    phone: '+51 900 111 222',
    role: Role.ADMINISTRADOR,
    status: RecordStatus.ACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const orderA1Id = '66666666-6666-4666-8666-666666666661';
  const orderA2Id = '66666666-6666-4666-8666-666666666663';
  const orderB1Id = '66666666-6666-4666-8666-666666666662';
  const routeStopA1Id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
  const key1 = '99999999-9999-4999-8999-999999999991';
  const key2 = '99999999-9999-4999-8999-999999999992';
  const key3 = '99999999-9999-4999-8999-999999999993';

  let ordersState: MockOrder[];
  let routeStopsState: MockRouteStop[];
  let deliveriesState: MockDelivery[];
  let transactionSpy: jest.Mock;

  const signToken = (user: User): string =>
    jwtService.sign(
      { sub: user.id, email: user.email, role: user.role },
      { secret: testJwtSecret, expiresIn: '1h' },
    );

  beforeAll(() => {
    originalJwtSecret = process.env.JWT_SECRET;
    originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
    process.env.JWT_SECRET = testJwtSecret;
    process.env.JWT_EXPIRES_IN = '1h';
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
    const users = [driverA, driverB, adminUser];

    ordersState = [
      {
        id: orderA1Id,
        orderNumber: 'PED-2026-0001',
        storeId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
        assignedDriverId: driverA.id,
        scheduledDate: routeDate,
        status: OrderStatus.PENDIENTE,
        totalAmount: new Prisma.Decimal('61.50'),
        notes: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: orderA2Id,
        orderNumber: 'PED-2026-0003',
        storeId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
        assignedDriverId: driverA.id,
        scheduledDate: routeDate,
        status: OrderStatus.ENTREGADO,
        totalAmount: new Prisma.Decimal('25.00'),
        notes: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: orderB1Id,
        orderNumber: 'PED-2026-0002',
        storeId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
        assignedDriverId: driverB.id,
        scheduledDate: routeDate,
        status: OrderStatus.PENDIENTE,
        totalAmount: new Prisma.Decimal('32.75'),
        notes: null,
        createdAt: now,
        updatedAt: now,
      },
    ];

    routeStopsState = [
      {
        id: routeStopA1Id,
        routeId: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
        storeId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
        orderId: orderA1Id,
        stopOrder: 1,
        visitStatus: VisitStatus.PENDIENTE,
        visitNotes: null,
        visitedAt: null,
        updatedAt: now,
        route: { driverId: driverA.id },
      },
    ];

    deliveriesState = [];

    const txClient = {
      delivery: {
        findUnique: jest.fn(
          ({ where }: { where: { idempotencyKey: string } }) => {
            const found = deliveriesState.find(
              (item) => item.idempotencyKey === where.idempotencyKey,
            );
            if (!found) {
              return Promise.resolve(null);
            }
            const order =
              ordersState.find((item) => item.id === found.orderId) ?? null;
            const routeStop = found.routeStopId
              ? (routeStopsState.find((item) => item.id === found.routeStopId) ??
                null)
              : null;
            return Promise.resolve({
              ...found,
              order,
              routeStop,
            });
          },
        ),
        create: jest.fn(
          ({
            data,
          }: {
            data: {
              idempotencyKey: string;
              orderId: string;
              routeStopId: string | null;
              driverId: string;
              result: DeliveryResult;
              recipientName: string | null;
              notes: string | null;
              recordedAt: Date;
            };
          }) => {
            const created: MockDelivery = {
              id: `88888888-8888-4888-8888-88888888888${deliveriesState.length + 1}`,
              idempotencyKey: data.idempotencyKey,
              orderId: data.orderId,
              routeStopId: data.routeStopId,
              driverId: data.driverId,
              result: data.result,
              recipientName: data.recipientName,
              notes: data.notes,
              recordedAt: data.recordedAt,
              confirmedAt: new Date('2026-03-10T15:10:00.000Z'),
            };
            deliveriesState.push(created);
            return Promise.resolve(created);
          },
        ),
      },
      order: {
        findUnique: jest.fn(({ where }: { where: { id: string } }) =>
          Promise.resolve(
            ordersState.find((item) => item.id === where.id) ?? null,
          ),
        ),
        update: jest.fn(
          ({
            where,
            data,
          }: {
            where: { id: string };
            data: { status: OrderStatus };
          }) => {
            const target = ordersState.find((item) => item.id === where.id);
            if (!target) {
              return Promise.reject(new Error('Order not found in mock'));
            }
            target.status = data.status;
            target.updatedAt = new Date('2026-03-10T15:10:00.000Z');
            return Promise.resolve(target);
          },
        ),
      },
      routeStop: {
        findUnique: jest.fn(({ where }: { where: { id: string } }) =>
          Promise.resolve(
            routeStopsState.find((item) => item.id === where.id) ?? null,
          ),
        ),
        findFirst: jest.fn(
          ({
            where,
          }: {
            where: { orderId?: string; route?: { driverId?: string } };
          }) =>
            Promise.resolve(
              routeStopsState.find(
                (item) =>
                  item.orderId === where.orderId &&
                  (!where.route?.driverId ||
                    item.route.driverId === where.route.driverId),
              ) ?? null,
            ),
        ),
        update: jest.fn(
          ({
            where,
            data,
          }: {
            where: { id: string };
            data: { visitStatus: VisitStatus; visitedAt: Date };
          }) => {
            const target = routeStopsState.find((item) => item.id === where.id);
            if (!target) {
              return Promise.reject(new Error('RouteStop not found in mock'));
            }
            target.visitStatus = data.visitStatus;
            target.visitedAt = data.visitedAt;
            target.updatedAt = data.visitedAt;
            return Promise.resolve(target);
          },
        ),
      },
    };

    transactionSpy = jest.fn(
      async <T>(callback: (tx: typeof txClient) => Promise<T>): Promise<T> =>
        callback(txClient),
    );

    const prismaMock = {
      user: {
        findUnique: jest.fn(
          ({ where }: { where: { id?: string; email?: string } }) =>
            Promise.resolve(
              users.find(
                (candidate) =>
                  (where.id !== undefined && candidate.id === where.id) ||
                  (where.email !== undefined &&
                    candidate.email === where.email),
              ) ?? null,
            ),
        ),
      },
      $transaction: transactionSpy,
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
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
    logger = moduleFixture.get(SanitizedLoggerService);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it('returns 201 Created on confirmed delivery, updates Order and RouteStop in transaction, and returns idempotentReplay false', async () => {
    const token = signToken(driverA);
    const payload = {
      idempotencyKey: key1,
      orderId: orderA1Id,
      routeStopId: routeStopA1Id,
      result: DeliveryResult.ENTREGADO,
      recipientName: 'Maria Quispe',
      notes: 'Signed receipt',
      recordedAt: '2026-03-10T15:05:00.000Z',
    };

    const response = await request(app.getHttpServer())
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send(payload)
      .expect(201);

    expect(transactionSpy).toHaveBeenCalledTimes(1);
    expect(deliveriesState).toHaveLength(1);
    expect(ordersState[0].status).toBe(OrderStatus.ENTREGADO);
    expect(routeStopsState[0].visitStatus).toBe(VisitStatus.VISITADA);

    expect(response.body).toMatchObject({
      idempotentReplay: false,
      delivery: {
        idempotencyKey: key1,
        orderId: orderA1Id,
        routeStopId: routeStopA1Id,
        driverId: driverA.id,
        result: DeliveryResult.ENTREGADO,
        recipientName: 'Maria Quispe',
        notes: 'Signed receipt',
        recordedAt: '2026-03-10T15:05:00.000Z',
      },
      updatedOrder: {
        id: orderA1Id,
        status: OrderStatus.ENTREGADO,
      },
      updatedRouteStop: {
        id: routeStopA1Id,
        visitStatus: VisitStatus.VISITADA,
      },
    });
    expect(response.body.delivery.confirmedAt).toMatch(ISO_DATE_REGEX);
    expect(response.body.updatedOrder.updatedAt).toMatch(ISO_DATE_REGEX);
    expect(response.body.updatedRouteStop.visitedAt).toMatch(ISO_DATE_REGEX);
  });

  it('returns 200 OK with idempotentReplay true and creates zero duplicates on identical replay', async () => {
    const token = signToken(driverA);
    const payload = {
      idempotencyKey: key1,
      orderId: orderA1Id,
      routeStopId: routeStopA1Id,
      result: DeliveryResult.ENTREGADO,
      recipientName: 'Maria Quispe',
      recordedAt: '2026-03-10T15:05:00.000Z',
    };

    const first = await request(app.getHttpServer())
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send(payload)
      .expect(201);

    const replay = await request(app.getHttpServer())
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send(payload)
      .expect(200);

    expect(deliveriesState).toHaveLength(1);
    expect(replay.body).toEqual({
      ...first.body,
      idempotentReplay: true,
    });
  });

  it('returns 409 IDEMPOTENCY_KEY_MISMATCH when reusing idempotencyKey with a different payload', async () => {
    const token = signToken(driverA);
    const originalPayload = {
      idempotencyKey: key1,
      orderId: orderA1Id,
      routeStopId: routeStopA1Id,
      result: DeliveryResult.ENTREGADO,
      recipientName: 'Maria Quispe',
      recordedAt: '2026-03-10T15:05:00.000Z',
    };

    await request(app.getHttpServer())
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send(originalPayload)
      .expect(201);

    const conflictResponse = await request(app.getHttpServer())
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ...originalPayload,
        result: DeliveryResult.INCIDENCIA,
        notes: 'Damaged box',
      })
      .expect(409);

    expect(conflictResponse.body).toMatchObject({
      statusCode: 409,
      code: 'IDEMPOTENCY_KEY_MISMATCH',
      path: '/api/deliveries',
    });
    expect(deliveriesState).toHaveLength(1);
  });

  it('returns 409 ORDER_ALREADY_FINALIZED when order is not PENDIENTE and a new idempotencyKey is sent', async () => {
    const token = signToken(driverA);

    const response = await request(app.getHttpServer())
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: key2,
        orderId: orderA2Id,
        result: DeliveryResult.ENTREGADO,
        recipientName: 'Maria Quispe',
        recordedAt: '2026-03-10T15:05:00.000Z',
      })
      .expect(409);

    expect(response.body).toMatchObject({
      statusCode: 409,
      code: 'ORDER_ALREADY_FINALIZED',
      path: '/api/deliveries',
    });
    expect(deliveriesState).toHaveLength(0);
  });

  it('returns 403 AUTH_FORBIDDEN_RESOURCE when a REPARTIDOR attempts to confirm another driver order', async () => {
    const token = signToken(driverA);

    const response = await request(app.getHttpServer())
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: key3,
        orderId: orderB1Id,
        result: DeliveryResult.ENTREGADO,
        recipientName: 'Lucia Torres',
        recordedAt: '2026-03-10T15:05:00.000Z',
      })
      .expect(403);

    expect(response.body).toMatchObject({
      statusCode: 403,
      code: 'AUTH_FORBIDDEN_RESOURCE',
      path: '/api/deliveries',
    });
    expect(deliveriesState).toHaveLength(0);
  });

  it('returns 403 when ADMINISTRADOR calls REPARTIDOR-only POST /api/deliveries', async () => {
    const token = signToken(adminUser);

    const response = await request(app.getHttpServer())
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: key3,
        orderId: orderA1Id,
        result: DeliveryResult.ENTREGADO,
        recipientName: 'Maria Quispe',
        recordedAt: '2026-03-10T15:05:00.000Z',
      })
      .expect(403);

    expect(response.body).toMatchObject({
      statusCode: 403,
      code: 'AUTH_FORBIDDEN_RESOURCE',
      path: '/api/deliveries',
    });
  });

  it('returns 404 RESOURCE_NOT_FOUND when orderId does not exist', async () => {
    const token = signToken(driverA);

    const response = await request(app.getHttpServer())
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: key3,
        orderId: '00000000-0000-4000-8000-000000000099',
        result: DeliveryResult.ENTREGADO,
        recipientName: 'Maria Quispe',
        recordedAt: '2026-03-10T15:05:00.000Z',
      })
      .expect(404);

    expect(response.body).toMatchObject({
      statusCode: 404,
      code: 'RESOURCE_NOT_FOUND',
      path: '/api/deliveries',
    });
  });

  describe('Conditional DTO validation (400 Bad Request)', () => {
    it('rejects ENTREGADO without recipientName', async () => {
      const token = signToken(driverA);

      const response = await request(app.getHttpServer())
        .post('/api/deliveries')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: key1,
          orderId: orderA1Id,
          result: DeliveryResult.ENTREGADO,
          recordedAt: '2026-03-10T15:05:00.000Z',
        })
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    });

    it('rejects NO_ENTREGADO without notes', async () => {
      const token = signToken(driverA);

      const response = await request(app.getHttpServer())
        .post('/api/deliveries')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: key1,
          orderId: orderA1Id,
          result: DeliveryResult.NO_ENTREGADO,
          recordedAt: '2026-03-10T15:05:00.000Z',
        })
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    });

    it('rejects INCIDENCIA without notes', async () => {
      const token = signToken(driverA);

      const response = await request(app.getHttpServer())
        .post('/api/deliveries')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: key1,
          orderId: orderA1Id,
          result: DeliveryResult.INCIDENCIA,
          recordedAt: '2026-03-10T15:05:00.000Z',
        })
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    });

    it('rejects non-UUID-v4 idempotencyKey', async () => {
      const token = signToken(driverA);

      const response = await request(app.getHttpServer())
        .post('/api/deliveries')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: 'not-a-valid-uuid-v4',
          orderId: orderA1Id,
          result: DeliveryResult.ENTREGADO,
          recipientName: 'Maria Quispe',
          recordedAt: '2026-03-10T15:05:00.000Z',
        })
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    });

    it('never leaks JWT tokens into SanitizedLoggerService output during delivery requests', async () => {
      const token = signToken(driverA);
      const stdoutChunks: string[] = [];
      const stderrChunks: string[] = [];
      jest.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
        stdoutChunks.push(String(chunk));
        return true;
      });
      jest.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
        stderrChunks.push(String(chunk));
        return true;
      });

      const logSpy = jest.spyOn(logger, 'log');
      const warnSpy = jest.spyOn(logger, 'warn');

      await request(app.getHttpServer())
        .post('/api/deliveries')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: key1,
          orderId: orderA1Id,
          routeStopId: routeStopA1Id,
          result: DeliveryResult.ENTREGADO,
          recipientName: 'Maria Quispe',
          recordedAt: '2026-03-10T15:05:00.000Z',
        })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/deliveries')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: key2,
          orderId: orderB1Id,
          result: DeliveryResult.ENTREGADO,
          recipientName: 'Lucia Torres',
          recordedAt: '2026-03-10T15:05:00.000Z',
        })
        .expect(403);

      expect(logSpy).toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalled();
      const combinedOutput = [...stdoutChunks, ...stderrChunks].join('\n');
      expect(combinedOutput).not.toContain(token);
    });
  });
});
