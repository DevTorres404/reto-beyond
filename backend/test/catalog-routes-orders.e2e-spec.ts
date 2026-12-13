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

describe('Catalog, Routes & Orders (e2e)', () => {
  const testJwtSecret = 'e2e-catalog-jwt-secret-key-at-least-32-characters';

  let app: INestApplication;
  let jwtService: JwtService;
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

  const storeA1 = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    code: 'TDA-001',
    name: 'Bodega El Sol',
    address: 'Av. Los Olivos 142',
    reference: 'Frente al parque',
    contactName: 'Maria Quispe',
    contactPhone: '+51 912 345 678',
    zone: 'Norte',
    status: RecordStatus.ACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const storeA2 = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    code: 'TDA-002',
    name: 'Minimarket San Martin',
    address: 'Jr. Las Flores 320',
    reference: null,
    contactName: 'Jorge Paredes',
    contactPhone: '+51 912 345 679',
    zone: 'Norte',
    status: RecordStatus.ACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const storeB1 = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    code: 'TDA-003',
    name: 'Tienda Sur Express',
    address: 'Av. Surco 890',
    reference: 'Esquina farmacia',
    contactName: 'Lucia Torres',
    contactPhone: '+51 912 999 888',
    zone: 'Sur',
    status: RecordStatus.ACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const product1 = {
    id: 'pppppppp-pppp-4ppp-8ppp-ppppppppppp1'.replace(/p/g, '4'),
    sku: 'BEB-001',
    name: 'Agua Mineral 625ml',
    description: 'Pack de agua mineral sin gas',
    unit: 'PACK x6',
    unitPrice: new Prisma.Decimal('14.50'),
    status: RecordStatus.ACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const product2 = {
    id: '55555555-5555-4555-8555-555555555552',
    sku: 'SNK-002',
    name: 'Galletas Integrales',
    description: 'Caja exhibidora de galletas integrales',
    unit: 'CAJA x12',
    unitPrice: new Prisma.Decimal('32.75'),
    status: RecordStatus.ACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const productInactiveAssigned = {
    id: '55555555-5555-4555-8555-555555555553',
    sku: 'DES-003',
    name: 'Edicion Limitada Jugo',
    description: 'Producto descontinuado presente en pedido asignado',
    unit: 'PACK x6',
    unitPrice: new Prisma.Decimal('18.00'),
    status: RecordStatus.INACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const productInactiveUnassigned = {
    id: '55555555-5555-4555-8555-555555555554',
    sku: 'DES-004',
    name: 'Producto Retirado',
    description: 'No activo y sin pedidos',
    unit: 'UNIDAD',
    unitPrice: new Prisma.Decimal('9.90'),
    status: RecordStatus.INACTIVO,
    createdAt: now,
    updatedAt: now,
  };

  const orderA1Id = '66666666-6666-4666-8666-666666666661';
  const orderB1Id = '66666666-6666-4666-8666-666666666662';

  const orderA1 = {
    id: orderA1Id,
    orderNumber: 'PED-2026-0001',
    storeId: storeA1.id,
    assignedDriverId: driverA.id,
    scheduledDate: routeDate,
    status: OrderStatus.PENDIENTE,
    totalAmount: new Prisma.Decimal('61.50'),
    notes: 'Entregar antes de mediodia',
    createdAt: now,
    updatedAt: now,
    store: storeA1,
    items: [
      {
        id: '77777777-7777-4777-8777-777777777771',
        orderId: orderA1Id,
        productId: product1.id,
        quantity: 3,
        unitPrice: new Prisma.Decimal('14.50'),
        lineSubtotal: new Prisma.Decimal('43.50'),
        product: product1,
      },
      {
        id: '77777777-7777-4777-8777-777777777772',
        orderId: orderA1Id,
        productId: productInactiveAssigned.id,
        quantity: 1,
        unitPrice: new Prisma.Decimal('18.00'),
        lineSubtotal: new Prisma.Decimal('18.00'),
        product: productInactiveAssigned,
      },
    ],
    deliveries: [
      {
        id: '88888888-8888-4888-8888-888888888881',
        idempotencyKey: '99999999-9999-4999-8999-999999999991',
        orderId: orderA1Id,
        routeStopId: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
        driverId: driverA.id,
        result: DeliveryResult.INCIDENCIA,
        recipientName: null,
        notes: 'Tienda cerrada temporalmente',
        recordedAt: now,
        confirmedAt: now,
      },
    ],
  };

  const orderB1 = {
    id: orderB1Id,
    orderNumber: 'PED-2026-0002',
    storeId: storeB1.id,
    assignedDriverId: driverB.id,
    scheduledDate: routeDate,
    status: OrderStatus.PENDIENTE,
    totalAmount: new Prisma.Decimal('32.75'),
    notes: null,
    createdAt: now,
    updatedAt: now,
    store: storeB1,
    items: [
      {
        id: '77777777-7777-4777-8777-777777777773',
        orderId: orderB1Id,
        productId: product2.id,
        quantity: 1,
        unitPrice: new Prisma.Decimal('32.75'),
        lineSubtotal: new Prisma.Decimal('32.75'),
        product: product2,
      },
    ],
    deliveries: [],
  };

  const routeA = {
    id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    code: 'RUT-NORTE-01',
    name: 'Ruta Norte Manana',
    driverId: driverA.id,
    routeDate,
    status: RouteStatus.EN_PROGRESO,
    createdAt: now,
    updatedAt: now,
    stops: [
      {
        id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
        routeId: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
        storeId: storeA2.id,
        orderId: null,
        stopOrder: 2,
        visitStatus: VisitStatus.PENDIENTE,
        visitNotes: null,
        visitedAt: null,
        updatedAt: now,
        store: storeA2,
        order: null,
      },
      {
        id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
        routeId: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
        storeId: storeA1.id,
        orderId: orderA1.id,
        stopOrder: 1,
        visitStatus: VisitStatus.PENDIENTE,
        visitNotes: 'Primera parada',
        visitedAt: null,
        updatedAt: now,
        store: storeA1,
        order: orderA1,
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
    const users = [driverA, driverB, adminUser];
    const stores = [storeA1, storeA2, storeB1];
    const products = [
      product1,
      product2,
      productInactiveAssigned,
      productInactiveUnassigned,
    ];
    const orders = [orderA1, orderB1];
    const routes = [routeA];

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
              OR?: Array<{
                orders?: { some?: { assignedDriverId?: string } };
                routeStops?: { some?: { route?: { driverId?: string } } };
              }>;
            };
          }) => {
            const orFilters = args?.where?.OR;
            let result = [...stores];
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
            result.sort((a, b) => a.name.localeCompare(b.name));
            return Promise.resolve(result);
          },
        ),
        findUnique: jest.fn(
          ({
            where,
          }: {
            where: { id: string };
            include?: Record<string, unknown>;
          }) => {
            const found = stores.find((store) => store.id === where.id);
            if (!found) {
              return Promise.resolve(null);
            }
            const relatedOrders = orders.filter((order) => order.storeId === found.id);
            const relatedRouteStops = routes.flatMap((route) =>
              route.stops
                .filter((stop) => stop.storeId === found.id)
                .map((stop) => ({ ...stop, route: { driverId: route.driverId } })),
            );
            return Promise.resolve({
              ...found,
              orders: relatedOrders,
              routeStops: relatedRouteStops,
            });
          },
        ),
      },
      product: {
        findMany: jest.fn(
          (args?: {
            where?: {
              OR?: Array<{
                status?: RecordStatus;
                orderItems?: {
                  some?: { order?: { assignedDriverId?: string } };
                };
              }>;
            };
          }) => {
            const orFilters = args?.where?.OR;
            let result = [...products];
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
            result.sort((a, b) => a.name.localeCompare(b.name));
            return Promise.resolve(result);
          },
        ),
        findUnique: jest.fn(({ where }: { where: { id: string } }) =>
          Promise.resolve(
            products.find((product) => product.id === where.id) ?? null,
          ),
        ),
      },
      order: {
        findMany: jest.fn(
          (args?: { where?: { assignedDriverId?: string } }) => {
            const driverId = args?.where?.assignedDriverId;
            const result = driverId
              ? orders.filter((order) => order.assignedDriverId === driverId)
              : [...orders];
            return Promise.resolve(result);
          },
        ),
        findUnique: jest.fn(({ where }: { where: { id: string } }) =>
          Promise.resolve(orders.find((order) => order.id === where.id) ?? null),
        ),
      },
      route: {
        findFirst: jest.fn(
          (args?: {
            where?: {
              driverId?: string;
              status?: { in?: RouteStatus[] };
            };
          }) => {
            const driverId = args?.where?.driverId;
            const allowedStatuses = args?.where?.status?.in ?? [
              RouteStatus.EN_PROGRESO,
              RouteStatus.PLANIFICADA,
            ];
            const found =
              routes.find(
                (route) =>
                  route.driverId === driverId &&
                  allowedStatuses.includes(route.status),
              ) ?? null;
            return Promise.resolve(found);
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

  describe('GET /api/stores & GET /api/stores/:id', () => {
    it('returns 401 when unauthenticated', async () => {
      await request(app.getHttpServer()).get('/api/stores').expect(401);
    });

    it('returns only stores linked to driver A orders or route stops', async () => {
      const token = signToken(driverA);
      const response = await request(app.getHttpServer())
        .get('/api/stores')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveLength(2);
      const ids = (response.body as Array<{ id: string }>).map((s) => s.id);
      expect(ids).toEqual(expect.arrayContaining([storeA1.id, storeA2.id]));
      expect(ids).not.toContain(storeB1.id);
      expect(response.body[0].updatedAt).toMatch(ISO_DATE_REGEX);
    });

    it('returns all stores for ADMINISTRADOR', async () => {
      const token = signToken(adminUser);
      const response = await request(app.getHttpServer())
        .get('/api/stores')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveLength(3);
      const ids = (response.body as Array<{ id: string }>).map((s) => s.id);
      expect(ids).toEqual(
        expect.arrayContaining([storeA1.id, storeA2.id, storeB1.id]),
      );
    });

    it('returns 200 for driver A accessing own store detail with related orders', async () => {
      const token = signToken(driverA);
      const response = await request(app.getHttpServer())
        .get(`/api/stores/${storeA1.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: storeA1.id,
        code: storeA1.code,
        name: storeA1.name,
        address: storeA1.address,
        zone: storeA1.zone,
        updatedAt: now.toISOString(),
      });
      expect(response.body.orders).toHaveLength(1);
      expect(response.body.orders[0]).toMatchObject({
        id: orderA1.id,
        orderNumber: orderA1.orderNumber,
        totalAmount: 61.5,
      });
    });

    it('returns 200 for ADMINISTRADOR accessing any store detail', async () => {
      const token = signToken(adminUser);
      const response = await request(app.getHttpServer())
        .get(`/api/stores/${storeB1.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.id).toBe(storeB1.id);
    });

    it('returns 403 when driver A requests driver B store', async () => {
      const token = signToken(driverA);
      const response = await request(app.getHttpServer())
        .get(`/api/stores/${storeB1.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
        code: 'AUTH_FORBIDDEN_RESOURCE',
        path: `/api/stores/${storeB1.id}`,
      });
    });

    it('returns 404 when store does not exist', async () => {
      const token = signToken(driverA);
      const missingId = '00000000-0000-4000-8000-000000000000';
      const response = await request(app.getHttpServer())
        .get(`/api/stores/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        code: 'RESOURCE_NOT_FOUND',
        path: `/api/stores/${missingId}`,
      });
    });
  });

  describe('GET /api/products & GET /api/products/:id', () => {
    it('returns active products plus products in assigned orders with numeric unitPrice and ISO-8601 updatedAt', async () => {
      const token = signToken(driverA);
      const response = await request(app.getHttpServer())
        .get('/api/products')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const items = response.body as Array<{
        id: string;
        sku: string;
        unitPrice: number;
        updatedAt: string;
      }>;
      const ids = items.map((p) => p.id);
      expect(ids).toEqual(
        expect.arrayContaining([
          product1.id,
          product2.id,
          productInactiveAssigned.id,
        ]),
      );
      expect(ids).not.toContain(productInactiveUnassigned.id);

      const foundP1 = items.find((p) => p.id === product1.id);
      expect(foundP1).toBeDefined();
      expect(typeof foundP1?.unitPrice).toBe('number');
      expect(foundP1?.unitPrice).toBe(14.5);
      expect(foundP1?.updatedAt).toMatch(ISO_DATE_REGEX);
    });

    it('returns 200 with numeric unitPrice and ISO-8601 updatedAt on GET /api/products/:id', async () => {
      const token = signToken(driverA);
      const response = await request(app.getHttpServer())
        .get(`/api/products/${product2.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toEqual({
        id: product2.id,
        sku: product2.sku,
        name: product2.name,
        description: product2.description,
        unit: product2.unit,
        unitPrice: 32.75,
        status: product2.status,
        updatedAt: now.toISOString(),
      });
      expect(typeof response.body.unitPrice).toBe('number');
    });

    it('returns 404 when product does not exist', async () => {
      const token = signToken(driverA);
      const missingId = '00000000-0000-4000-8000-000000000099';
      const response = await request(app.getHttpServer())
        .get(`/api/products/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        code: 'RESOURCE_NOT_FOUND',
        path: `/api/products/${missingId}`,
      });
    });
  });

  describe('GET /api/orders/assigned & GET /api/orders/:id', () => {
    it('returns only orders assigned to driver A with items, store summary, and deliveries', async () => {
      const token = signToken(driverA);
      const response = await request(app.getHttpServer())
        .get('/api/orders/assigned')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveLength(1);
      expect(response.body[0]).toMatchObject({
        id: orderA1.id,
        orderNumber: orderA1.orderNumber,
        storeId: storeA1.id,
        assignedDriverId: driverA.id,
        status: OrderStatus.PENDIENTE,
        totalAmount: 61.5,
        updatedAt: now.toISOString(),
        store: {
          id: storeA1.id,
          code: storeA1.code,
          name: storeA1.name,
          address: storeA1.address,
          zone: storeA1.zone,
        },
      });
      expect(response.body[0].items).toHaveLength(2);
      expect(response.body[0].items[0]).toMatchObject({
        productId: product1.id,
        productSku: product1.sku,
        productName: product1.name,
        productUnit: product1.unit,
        quantity: 3,
        unitPrice: 14.5,
        lineSubtotal: 43.5,
      });
      expect(response.body[0].deliveries).toHaveLength(1);
      expect(response.body[0].deliveries[0]).toMatchObject({
        id: orderA1.deliveries[0].id,
        result: DeliveryResult.INCIDENCIA,
        confirmedAt: now.toISOString(),
      });
    });

    it('returns 200 when driver A requests own order detail', async () => {
      const token = signToken(driverA);
      const response = await request(app.getHttpServer())
        .get(`/api/orders/${orderA1.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.id).toBe(orderA1.id);
      expect(response.body.items).toHaveLength(2);
      expect(response.body.deliveries).toHaveLength(1);
    });

    it('returns 200 when ADMINISTRADOR requests driver B order detail', async () => {
      const token = signToken(adminUser);
      const response = await request(app.getHttpServer())
        .get(`/api/orders/${orderB1.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.id).toBe(orderB1.id);
      expect(response.body.assignedDriverId).toBe(driverB.id);
    });

    it('returns 403 when driver A requests driver B order', async () => {
      const token = signToken(driverA);
      const response = await request(app.getHttpServer())
        .get(`/api/orders/${orderB1.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
        code: 'AUTH_FORBIDDEN_RESOURCE',
        path: `/api/orders/${orderB1.id}`,
      });
    });

    it('returns 404 when order does not exist', async () => {
      const token = signToken(driverA);
      const missingId = '00000000-0000-4000-8000-000000000077';
      const response = await request(app.getHttpServer())
        .get(`/api/orders/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        code: 'RESOURCE_NOT_FOUND',
        path: `/api/orders/${missingId}`,
      });
    });
  });

  describe('GET /api/routes/current', () => {
    it('returns 200 with active route and stops ordered by stopOrder ASC', async () => {
      const token = signToken(driverA);
      const response = await request(app.getHttpServer())
        .get('/api/routes/current')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: routeA.id,
        code: routeA.code,
        name: routeA.name,
        driverId: driverA.id,
        status: RouteStatus.EN_PROGRESO,
        routeDate: routeDate.toISOString(),
        updatedAt: now.toISOString(),
      });
      expect(response.body.stops).toHaveLength(2);
      expect(response.body.stops[0].stopOrder).toBe(1);
      expect(response.body.stops[0].store.id).toBe(storeA1.id);
      expect(response.body.stops[0].order).toMatchObject({
        id: orderA1.id,
        orderNumber: orderA1.orderNumber,
        status: OrderStatus.PENDIENTE,
      });
      expect(response.body.stops[1].stopOrder).toBe(2);
      expect(response.body.stops[1].store.id).toBe(storeA2.id);
      expect(response.body.stops[1].order).toBeNull();
    });

    it('returns 200 with null when driver has no active route', async () => {
      const token = signToken(driverB);
      const response = await request(app.getHttpServer())
        .get('/api/routes/current')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toBeNull();
    });

    it('returns 403 when ADMINISTRADOR calls REPARTIDOR-only route endpoint', async () => {
      const token = signToken(adminUser);
      const response = await request(app.getHttpServer())
        .get('/api/routes/current')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      expect(response.body).toMatchObject({
        statusCode: 403,
        code: 'AUTH_FORBIDDEN_RESOURCE',
        path: '/api/routes/current',
      });
    });
  });
});
