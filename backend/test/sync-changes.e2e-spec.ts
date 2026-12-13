import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import {
  DeliveryResult,
  OrderStatus,
  Prisma,
  RecordStatus,
  Role,
  RouteStatus,
  VisitStatus,
  type User,
} from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('Incremental Sync Changes (e2e)', () => {
  const testJwtSecret = 'e2e-sync-changes-jwt-secret-key-at-least-32-chars';

  let app: INestApplication;
  let jwtService: JwtService;
  let originalJwtSecret: string | undefined;
  let originalJwtExpiresIn: string | undefined;

  const beforeSince = new Date('2026-03-10T10:00:00.000Z');
  const sinceTimestamp = '2026-03-10T12:00:00.000Z';
  const afterSince = new Date('2026-03-10T14:30:00.000Z');
  const futureSinceTimestamp = '2026-03-10T18:00:00.000Z';
  const routeDate = new Date('2026-03-10T00:00:00.000Z');

  const driverA: User = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'carlos.mendoza@rutastock.local',
    passwordHash: '$2a$10$hashdrivera',
    fullName: 'Carlos Mendoza',
    phone: '+51 987 654 321',
    role: Role.REPARTIDOR,
    status: RecordStatus.ACTIVO,
    createdAt: beforeSince,
    updatedAt: beforeSince,
  };

  const driverB: User = {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'elena.vasquez@rutastock.local',
    passwordHash: '$2a$10$hashdriverb',
    fullName: 'Elena Vasquez',
    phone: '+51 987 111 222',
    role: Role.REPARTIDOR,
    status: RecordStatus.ACTIVO,
    createdAt: beforeSince,
    updatedAt: beforeSince,
  };

  const storeAOld = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    code: 'TDA-001',
    name: 'Bodega El Sol',
    address: 'Av. Los Olivos 142',
    reference: 'Frente al parque',
    contactName: 'Maria Quispe',
    contactPhone: '+51 912 345 678',
    zone: 'Norte',
    status: RecordStatus.ACTIVO,
    createdAt: beforeSince,
    updatedAt: beforeSince,
  };

  const storeAUpdated = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    code: 'TDA-002',
    name: 'Minimarket San Martin',
    address: 'Jr. Las Flores 320',
    reference: null,
    contactName: 'Jorge Paredes',
    contactPhone: '+51 912 345 679',
    zone: 'Norte',
    status: RecordStatus.ACTIVO,
    createdAt: beforeSince,
    updatedAt: afterSince,
  };

  const storeBUpdated = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    code: 'TDA-003',
    name: 'Tienda Sur Express',
    address: 'Av. Surco 890',
    reference: 'Esquina farmacia',
    contactName: 'Lucia Torres',
    contactPhone: '+51 912 999 888',
    zone: 'Sur',
    status: RecordStatus.ACTIVO,
    createdAt: beforeSince,
    updatedAt: afterSince,
  };

  const productOld = {
    id: '44444444-4444-4444-8444-444444444441',
    sku: 'BEB-001',
    name: 'Agua Mineral 625ml',
    description: 'Pack de agua mineral sin gas',
    unit: 'PACK x6',
    unitPrice: new Prisma.Decimal('14.50'),
    status: RecordStatus.ACTIVO,
    createdAt: beforeSince,
    updatedAt: beforeSince,
  };

  const productUpdated = {
    id: '55555555-5555-4555-8555-555555555552',
    sku: 'SNK-002',
    name: 'Galletas Integrales',
    description: 'Caja exhibidora de galletas integrales',
    unit: 'CAJA x12',
    unitPrice: new Prisma.Decimal('32.75'),
    status: RecordStatus.ACTIVO,
    createdAt: beforeSince,
    updatedAt: afterSince,
  };

  const deliveryAOld = {
    id: '88888888-8888-4888-8888-888888888881',
    idempotencyKey: '99999999-9999-4999-8999-999999999991',
    orderId: '66666666-6666-4666-8666-666666666661',
    routeStopId: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
    driverId: driverA.id,
    result: DeliveryResult.ENTREGADO,
    recipientName: 'Maria Quispe',
    notes: 'Delivered before sync cutoff',
    recordedAt: beforeSince,
    confirmedAt: beforeSince,
  };

  const deliveryAUpdated = {
    id: '88888888-8888-4888-8888-888888888882',
    idempotencyKey: '99999999-9999-4999-8999-999999999992',
    orderId: '66666666-6666-4666-8666-666666666662',
    routeStopId: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
    driverId: driverA.id,
    result: DeliveryResult.ENTREGADO,
    recipientName: 'Jorge Paredes',
    notes: 'Delivered after sync cutoff',
    recordedAt: afterSince,
    confirmedAt: afterSince,
  };

  const deliveryBUpdated = {
    id: '88888888-8888-4888-8888-888888888883',
    idempotencyKey: '99999999-9999-4999-8999-999999999993',
    orderId: '66666666-6666-4666-8666-666666666663',
    routeStopId: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
    driverId: driverB.id,
    result: DeliveryResult.INCIDENCIA,
    recipientName: null,
    notes: 'Store closed temporarily',
    recordedAt: afterSince,
    confirmedAt: afterSince,
  };

  const orderAOld = {
    id: '66666666-6666-4666-8666-666666666661',
    orderNumber: 'PED-2026-0001',
    storeId: storeAOld.id,
    assignedDriverId: driverA.id,
    scheduledDate: routeDate,
    status: OrderStatus.ENTREGADO,
    totalAmount: new Prisma.Decimal('43.50'),
    notes: 'Older order',
    createdAt: beforeSince,
    updatedAt: beforeSince,
    store: storeAOld,
    items: [
      {
        id: '77777777-7777-4777-8777-777777777771',
        orderId: '66666666-6666-4666-8666-666666666661',
        productId: productOld.id,
        quantity: 3,
        unitPrice: new Prisma.Decimal('14.50'),
        lineSubtotal: new Prisma.Decimal('43.50'),
        product: productOld,
      },
    ],
    deliveries: [deliveryAOld],
  };

  const orderAUpdated = {
    id: '66666666-6666-4666-8666-666666666662',
    orderNumber: 'PED-2026-0002',
    storeId: storeAUpdated.id,
    assignedDriverId: driverA.id,
    scheduledDate: routeDate,
    status: OrderStatus.ENTREGADO,
    totalAmount: new Prisma.Decimal('32.75'),
    notes: 'Updated order for driver A',
    createdAt: beforeSince,
    updatedAt: afterSince,
    store: storeAUpdated,
    items: [
      {
        id: '77777777-7777-4777-8777-777777777772',
        orderId: '66666666-6666-4666-8666-666666666662',
        productId: productUpdated.id,
        quantity: 1,
        unitPrice: new Prisma.Decimal('32.75'),
        lineSubtotal: new Prisma.Decimal('32.75'),
        product: productUpdated,
      },
    ],
    deliveries: [deliveryAUpdated],
  };

  const orderBUpdated = {
    id: '66666666-6666-4666-8666-666666666663',
    orderNumber: 'PED-2026-0003',
    storeId: storeBUpdated.id,
    assignedDriverId: driverB.id,
    scheduledDate: routeDate,
    status: OrderStatus.INCIDENCIA,
    totalAmount: new Prisma.Decimal('32.75'),
    notes: 'Updated order for driver B',
    createdAt: beforeSince,
    updatedAt: afterSince,
    store: storeBUpdated,
    items: [
      {
        id: '77777777-7777-4777-8777-777777777773',
        orderId: '66666666-6666-4666-8666-666666666663',
        productId: productUpdated.id,
        quantity: 1,
        unitPrice: new Prisma.Decimal('32.75'),
        lineSubtotal: new Prisma.Decimal('32.75'),
        product: productUpdated,
      },
    ],
    deliveries: [deliveryBUpdated],
  };

  const routeAOld = {
    id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    code: 'RUT-NORTE-00',
    name: 'Ruta Norte Anterior',
    driverId: driverA.id,
    routeDate,
    status: RouteStatus.COMPLETADA,
    createdAt: beforeSince,
    updatedAt: beforeSince,
    stops: [
      {
        id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
        routeId: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
        storeId: storeAOld.id,
        orderId: orderAOld.id,
        stopOrder: 1,
        visitStatus: VisitStatus.VISITADA,
        visitNotes: 'Completed earlier',
        visitedAt: beforeSince,
        updatedAt: beforeSince,
        store: storeAOld,
        order: orderAOld,
      },
    ],
  };

  const routeAUpdated = {
    id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
    code: 'RUT-NORTE-01',
    name: 'Ruta Norte Actual',
    driverId: driverA.id,
    routeDate,
    status: RouteStatus.EN_PROGRESO,
    createdAt: beforeSince,
    updatedAt: afterSince,
    stops: [
      {
        id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
        routeId: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
        storeId: storeAUpdated.id,
        orderId: orderAUpdated.id,
        stopOrder: 1,
        visitStatus: VisitStatus.VISITADA,
        visitNotes: 'Visited after sync cutoff',
        visitedAt: afterSince,
        updatedAt: afterSince,
        store: storeAUpdated,
        order: orderAUpdated,
      },
    ],
  };

  const routeBUpdated = {
    id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
    code: 'RUT-SUR-01',
    name: 'Ruta Sur Actual',
    driverId: driverB.id,
    routeDate,
    status: RouteStatus.EN_PROGRESO,
    createdAt: beforeSince,
    updatedAt: afterSince,
    stops: [
      {
        id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
        routeId: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
        storeId: storeBUpdated.id,
        orderId: orderBUpdated.id,
        stopOrder: 1,
        visitStatus: VisitStatus.PENDIENTE,
        visitNotes: null,
        visitedAt: null,
        updatedAt: afterSince,
        store: storeBUpdated,
        order: orderBUpdated,
      },
    ],
  };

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
    const users = [driverA, driverB];
    const stores = [storeAOld, storeAUpdated, storeBUpdated];
    const products = [productOld, productUpdated];
    const orders = [orderAOld, orderAUpdated, orderBUpdated];
    const routes = [routeAOld, routeAUpdated, routeBUpdated];
    const deliveries = [deliveryAOld, deliveryAUpdated, deliveryBUpdated];

    const storeVisibleToDriver = (storeId: string, driverId: string): boolean => {
      const hasOrder = orders.some(
        (order) => order.storeId === storeId && order.assignedDriverId === driverId,
      );
      const hasRouteStop = routes.some(
        (route) =>
          route.driverId === driverId &&
          route.stops.some((stop) => stop.storeId === storeId),
      );
      return hasOrder || hasRouteStop;
    };

    const prismaMock = {
      user: {
        findUnique: jest.fn(({ where }: { where: { id?: string; email?: string } }) =>
          Promise.resolve(
            users.find(
              (candidate) =>
                (where.id !== undefined && candidate.id === where.id) ||
                (where.email !== undefined && candidate.email === where.email),
            ) ?? null,
          ),
        ),
      },
      store: {
        findMany: jest.fn(
          (args?: {
            where?: {
              updatedAt?: { gt?: Date };
              OR?: Array<{
                orders?: { some?: { assignedDriverId?: string } };
                routeStops?: { some?: { route?: { driverId?: string } } };
              }>;
            };
          }) => {
            let result = [...stores];
            const gt = args?.where?.updatedAt?.gt;
            if (gt) {
              result = result.filter((store) => store.updatedAt > gt);
            }
            const orFilters = args?.where?.OR;
            if (orFilters && orFilters.length > 0) {
              const driverId =
                orFilters[0]?.orders?.some?.assignedDriverId ??
                orFilters[1]?.routeStops?.some?.route?.driverId;
              if (driverId) {
                result = result.filter((store) =>
                  storeVisibleToDriver(store.id, driverId),
                );
              }
            }
            return Promise.resolve(result);
          },
        ),
      },
      product: {
        findMany: jest.fn(
          (args?: {
            where?: {
              updatedAt?: { gt?: Date };
              OR?: Array<{
                status?: RecordStatus;
                orderItems?: {
                  some?: { order?: { assignedDriverId?: string } };
                };
              }>;
            };
          }) => {
            let result = [...products];
            const gt = args?.where?.updatedAt?.gt;
            if (gt) {
              result = result.filter((product) => product.updatedAt > gt);
            }
            const orFilters = args?.where?.OR;
            if (orFilters && orFilters.length > 0) {
              const driverId =
                orFilters[1]?.orderItems?.some?.order?.assignedDriverId;
              result = result.filter((product) => {
                if (product.status === RecordStatus.ACTIVO) {
                  return true;
                }
                if (!driverId) {
                  return false;
                }
                return orders.some(
                  (order) =>
                    order.assignedDriverId === driverId &&
                    order.items.some((item) => item.productId === product.id),
                );
              });
            }
            return Promise.resolve(result);
          },
        ),
      },
      order: {
        findMany: jest.fn(
          (args?: {
            where?: {
              assignedDriverId?: string;
              updatedAt?: { gt?: Date };
            };
          }) => {
            let result = [...orders];
            const driverId = args?.where?.assignedDriverId;
            if (driverId) {
              result = result.filter((order) => order.assignedDriverId === driverId);
            }
            const gt = args?.where?.updatedAt?.gt;
            if (gt) {
              result = result.filter((order) => order.updatedAt > gt);
            }
            return Promise.resolve(result);
          },
        ),
      },
      route: {
        findMany: jest.fn(
          (args?: {
            where?: {
              driverId?: string;
              updatedAt?: { gt?: Date };
              OR?: Array<{
                updatedAt?: { gt?: Date };
                stops?: { some?: { updatedAt?: { gt?: Date } } };
              }>;
            };
          }) => {
            let result = [...routes];
            const driverId = args?.where?.driverId;
            if (driverId) {
              result = result.filter((route) => route.driverId === driverId);
            }
            const directGt = args?.where?.updatedAt?.gt;
            if (directGt) {
              result = result.filter((route) => route.updatedAt > directGt);
            }
            const orFilters = args?.where?.OR;
            if (orFilters && orFilters.length > 0) {
              const routeGt = orFilters[0]?.updatedAt?.gt;
              const stopGt = orFilters[1]?.stops?.some?.updatedAt?.gt;
              result = result.filter(
                (route) =>
                  (routeGt !== undefined && route.updatedAt > routeGt) ||
                  (stopGt !== undefined &&
                    route.stops.some((stop) => stop.updatedAt > stopGt)),
              );
            }
            return Promise.resolve(result);
          },
        ),
      },
      delivery: {
        findMany: jest.fn(
          (args?: {
            where?: {
              driverId?: string;
              confirmedAt?: { gt?: Date };
            };
          }) => {
            let result = [...deliveries];
            const driverId = args?.where?.driverId;
            if (driverId) {
              result = result.filter((delivery) => delivery.driverId === driverId);
            }
            const gt = args?.where?.confirmedAt?.gt;
            if (gt) {
              result = result.filter((delivery) => delivery.confirmedAt > gt);
            }
            return Promise.resolve(result);
          },
        ),
      },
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
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  describe('GET /api/sync/changes', () => {
    it('returns 401 when JWT is missing', async () => {
      await request(app.getHttpServer())
        .get('/api/sync/changes')
        .query({ since: sinceTimestamp })
        .expect(401);
    });

    it('returns 400 when since query parameter is missing', async () => {
      const token = signToken(driverA);

      await request(app.getHttpServer())
        .get('/api/sync/changes')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);
    });

    it('returns 400 when since is not a valid ISO-8601 timestamp', async () => {
      const token = signToken(driverA);

      await request(app.getHttpServer())
        .get('/api/sync/changes')
        .query({ since: 'not-a-valid-timestamp' })
        .set('Authorization', `Bearer ${token}`)
        .expect(400);
    });

    it('returns 200 with only authenticated driver A entities updated after since', async () => {
      const token = signToken(driverA);

      const response = await request(app.getHttpServer())
        .get('/api/sync/changes')
        .query({ since: sinceTimestamp })
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.serverTime).toMatch(ISO_DATE_REGEX);
      expect(response.body.since).toBe(sinceTimestamp);

      expect(response.body.stores).toHaveLength(1);
      expect(response.body.stores[0]).toMatchObject({
        id: storeAUpdated.id,
        code: storeAUpdated.code,
        updatedAt: afterSince.toISOString(),
      });

      expect(response.body.products).toHaveLength(1);
      expect(response.body.products[0]).toMatchObject({
        id: productUpdated.id,
        sku: productUpdated.sku,
        unitPrice: 32.75,
        updatedAt: afterSince.toISOString(),
      });

      expect(response.body.orders).toHaveLength(1);
      expect(response.body.orders[0]).toMatchObject({
        id: orderAUpdated.id,
        orderNumber: orderAUpdated.orderNumber,
        assignedDriverId: driverA.id,
        totalAmount: 32.75,
        updatedAt: afterSince.toISOString(),
      });

      expect(response.body.routes).toHaveLength(1);
      expect(response.body.routes[0]).toMatchObject({
        id: routeAUpdated.id,
        code: routeAUpdated.code,
        driverId: driverA.id,
        updatedAt: afterSince.toISOString(),
      });

      expect(response.body.deliveries).toHaveLength(1);
      expect(response.body.deliveries[0]).toMatchObject({
        id: deliveryAUpdated.id,
        orderId: orderAUpdated.id,
        driverId: driverA.id,
        confirmedAt: afterSince.toISOString(),
      });
    });

    it('enforces RF12 driver isolation so driver A never receives driver B entities and vice versa', async () => {
      const tokenA = signToken(driverA);
      const responseA = await request(app.getHttpServer())
        .get('/api/sync/changes')
        .query({ since: sinceTimestamp })
        .set('Authorization', `Bearer ${tokenA}`)
        .expect(200);

      expect(
        (responseA.body.stores as Array<{ id: string }>).map((s) => s.id),
      ).not.toContain(storeBUpdated.id);
      expect(
        (responseA.body.orders as Array<{ id: string }>).map((o) => o.id),
      ).not.toContain(orderBUpdated.id);
      expect(
        (responseA.body.routes as Array<{ id: string }>).map((r) => r.id),
      ).not.toContain(routeBUpdated.id);
      expect(
        (responseA.body.deliveries as Array<{ id: string }>).map((d) => d.id),
      ).not.toContain(deliveryBUpdated.id);

      const tokenB = signToken(driverB);
      const responseB = await request(app.getHttpServer())
        .get('/api/sync/changes')
        .query({ since: sinceTimestamp })
        .set('Authorization', `Bearer ${tokenB}`)
        .expect(200);

      expect(
        (responseB.body.stores as Array<{ id: string }>).map((s) => s.id),
      ).toEqual([storeBUpdated.id]);
      expect(
        (responseB.body.orders as Array<{ id: string }>).map((o) => o.id),
      ).toEqual([orderBUpdated.id]);
      expect(
        (responseB.body.routes as Array<{ id: string }>).map((r) => r.id),
      ).toEqual([routeBUpdated.id]);
      expect(
        (responseB.body.deliveries as Array<{ id: string }>).map((d) => d.id),
      ).toEqual([deliveryBUpdated.id]);
    });

    it('returns empty delta arrays when no entities changed after since', async () => {
      const token = signToken(driverA);

      const response = await request(app.getHttpServer())
        .get('/api/sync/changes')
        .query({ since: futureSinceTimestamp })
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.serverTime).toMatch(ISO_DATE_REGEX);
      expect(response.body.since).toBe(futureSinceTimestamp);
      expect(response.body.stores).toEqual([]);
      expect(response.body.products).toEqual([]);
      expect(response.body.orders).toEqual([]);
      expect(response.body.routes).toEqual([]);
      expect(response.body.deliveries).toEqual([]);
    });
  });
});
