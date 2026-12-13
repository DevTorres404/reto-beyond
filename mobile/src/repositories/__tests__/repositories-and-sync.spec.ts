import { DatabaseClient } from '../../database/DatabaseClient';
import {
  BackendUnavailableError,
  HttpClient,
  MalformedPayloadError,
  NetworkOfflineError,
  TimeoutError
} from '../../services/http/HttpClient';
import { ConnectivityAndSyncManager } from '../../sync/ConnectivityAndSyncManager';
import { FullSyncService } from '../../sync/FullSyncService';
import {
  ENABLE_OFFLINE_WRITE_QUEUE,
  NoopPendingOperationQueue
} from '../../sync/PendingOperationQueue';
import { AuthRepository } from '../AuthRepository';
import { DeliveryRepository } from '../DeliveryRepository';
import { OrderRepository } from '../OrderRepository';
import { ProductRepository } from '../ProductRepository';
import { RouteRepository } from '../RouteRepository';
import { StoreRepository } from '../StoreRepository';
import { InMemorySQLiteDouble } from '../../../test/InMemorySQLiteDouble';

const USER_CARLOS = '11111111-1111-4111-8111-111111111111';
const USER_ELENA = '22222222-2222-4222-8222-222222222222';
const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
    json: async () => body
  } as unknown as Response;
}

function createValidRemoteFixtures(overrides: { storeName?: string; orderNotes?: string } = {}) {
  const storeName = overrides.storeName ?? 'Tienda El Progreso';
  const orderNotes = overrides.orderNotes ?? 'Deliver before noon';

  return {
    me: {
      id: USER_CARLOS,
      email: 'carlos.mendoza@rutastock.local',
      fullName: 'Carlos Mendoza',
      phone: '+57 300 111 2233',
      role: 'REPARTIDOR' as const
    },
    stores: [
      {
        id: 'store-1',
        code: 'STR-001',
        name: storeName,
        address: 'Calle 10 #25-40',
        reference: 'Next to Central Park',
        contactName: 'Maria Gomez',
        contactPhone: '+57 310 555 0101',
        zone: 'Zona Norte',
        status: 'ACTIVO' as const,
        updatedAt: '2026-04-01T10:00:00.000Z'
      },
      {
        id: 'store-2',
        code: 'STR-002',
        name: 'Minimarket La Esquina',
        address: 'Carrera 15 #8-20',
        reference: null,
        contactName: 'Jorge Ruiz',
        contactPhone: '+57 310 555 0102',
        zone: 'Zona Centro',
        status: 'ACTIVO' as const,
        updatedAt: '2026-04-01T10:00:00.000Z'
      }
    ],
    products: [
      {
        id: 'prod-1',
        sku: 'SKU-ARR-001',
        name: 'Premium White Rice 5kg',
        description: 'Long-grain white rice bag, 5 kg retail pack',
        unit: 'CAJA x12',
        unitPrice: 14.5,
        status: 'ACTIVO' as const,
        updatedAt: '2026-04-01T10:00:00.000Z'
      },
      {
        id: 'prod-2',
        sku: 'SKU-ACE-002',
        name: 'Sunflower Cooking Oil 1L',
        description: 'Refined sunflower oil bottle',
        unit: 'PACK x6',
        unitPrice: 18.0,
        status: 'ACTIVO' as const,
        updatedAt: '2026-04-01T10:00:00.000Z'
      }
    ],
    orders: [
      {
        id: 'order-1',
        orderNumber: 'ORD-2026-0001',
        storeId: 'store-1',
        assignedDriverId: USER_CARLOS,
        scheduledDate: '2026-04-01',
        status: 'PENDIENTE' as const,
        totalAmount: 58.0,
        notes: orderNotes,
        updatedAt: '2026-04-01T10:00:00.000Z',
        store: {
          id: 'store-1',
          code: 'STR-001',
          name: storeName,
          address: 'Calle 10 #25-40',
          zone: 'Zona Norte',
          contactName: 'Maria Gomez',
          contactPhone: '+57 310 555 0101'
        },
        items: [
          {
            id: 'item-1',
            orderId: 'order-1',
            productId: 'prod-1',
            productSku: 'SKU-ARR-001',
            productName: 'Premium White Rice 5kg',
            productUnit: 'CAJA x12',
            quantity: 4,
            unitPrice: 14.5,
            lineSubtotal: 58.0
          }
        ],
        deliveries: []
      },
      {
        id: 'order-2',
        orderNumber: 'ORD-2026-0002',
        storeId: 'store-2',
        assignedDriverId: USER_CARLOS,
        scheduledDate: '2026-04-01',
        status: 'ENTREGADO' as const,
        totalAmount: 36.0,
        notes: null,
        updatedAt: '2026-04-01T11:00:00.000Z',
        store: {
          id: 'store-2',
          code: 'STR-002',
          name: 'Minimarket La Esquina',
          address: 'Carrera 15 #8-20',
          zone: 'Zona Centro',
          contactName: 'Jorge Ruiz',
          contactPhone: '+57 310 555 0102'
        },
        items: [
          {
            id: 'item-2',
            orderId: 'order-2',
            productId: 'prod-2',
            productSku: 'SKU-ACE-002',
            productName: 'Sunflower Cooking Oil 1L',
            productUnit: 'PACK x6',
            quantity: 2,
            unitPrice: 18.0,
            lineSubtotal: 36.0
          }
        ],
        deliveries: [
          {
            id: 'deliv-existing-1',
            idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            orderId: 'order-2',
            routeStopId: 'stop-2',
            driverId: USER_CARLOS,
            result: 'ENTREGADO' as const,
            recipientName: 'Jorge Ruiz',
            notes: 'Signed receipt',
            recordedAt: '2026-04-01T10:55:00.000Z',
            confirmedAt: '2026-04-01T11:00:00.000Z'
          }
        ]
      },
      {
        id: 'order-3',
        orderNumber: 'ORD-2026-0003',
        storeId: 'store-2',
        assignedDriverId: USER_CARLOS,
        scheduledDate: '2026-04-01',
        status: 'INCIDENCIA' as const,
        totalAmount: 18.0,
        notes: 'Damaged box reported',
        updatedAt: '2026-04-01T11:30:00.000Z',
        store: {
          id: 'store-2',
          code: 'STR-002',
          name: 'Minimarket La Esquina',
          address: 'Carrera 15 #8-20',
          zone: 'Zona Centro',
          contactName: 'Jorge Ruiz',
          contactPhone: '+57 310 555 0102'
        },
        items: [],
        deliveries: []
      }
    ],
    route: {
      id: 'route-1',
      code: 'RT-NORTE-01',
      name: 'Ruta Norte',
      driverId: USER_CARLOS,
      routeDate: '2026-04-01',
      status: 'EN_PROGRESO' as const,
      updatedAt: '2026-04-01T10:00:00.000Z',
      stops: [
        {
          id: 'stop-2',
          routeId: 'route-1',
          storeId: 'store-2',
          orderId: 'order-2',
          stopOrder: 2,
          visitStatus: 'VISITADA' as const,
          visitNotes: 'Completed',
          visitedAt: '2026-04-01T11:00:00.000Z',
          updatedAt: '2026-04-01T11:00:00.000Z',
          store: {
            id: 'store-2',
            code: 'STR-002',
            name: 'Minimarket La Esquina',
            address: 'Carrera 15 #8-20',
            zone: 'Zona Centro'
          },
          order: {
            id: 'order-2',
            orderNumber: 'ORD-2026-0002',
            status: 'ENTREGADO' as const
          }
        },
        {
          id: 'stop-1',
          routeId: 'route-1',
          storeId: 'store-1',
          orderId: 'order-1',
          stopOrder: 1,
          visitStatus: 'PENDIENTE' as const,
          visitNotes: null,
          visitedAt: null,
          updatedAt: '2026-04-01T10:00:00.000Z',
          store: {
            id: 'store-1',
            code: 'STR-001',
            name: storeName,
            address: 'Calle 10 #25-40',
            zone: 'Zona Norte'
          },
          order: {
            id: 'order-1',
            orderNumber: 'ORD-2026-0001',
            status: 'PENDIENTE' as const
          }
        }
      ]
    }
  };
}

function createFetchForFixtures(fixtures: ReturnType<typeof createValidRemoteFixtures>) {
  return jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/api/auth/me')) {
      return jsonResponse(fixtures.me);
    }
    if (url.endsWith('/api/stores')) {
      return jsonResponse(fixtures.stores);
    }
    if (url.endsWith('/api/products')) {
      return jsonResponse(fixtures.products);
    }
    if (url.endsWith('/api/orders/assigned')) {
      return jsonResponse(fixtures.orders);
    }
    if (url.endsWith('/api/routes/current')) {
      return jsonResponse(fixtures.route);
    }
    return jsonResponse({ message: `Unexpected URL: ${url}` }, 404);
  }) as unknown as typeof fetch;
}

describe('Phase 11: Local-First Repositories, Delivery Confirmation & Atomic FullSyncService', () => {
  let sqlite: InMemorySQLiteDouble;
  let db: DatabaseClient;

  beforeEach(async () => {
    sqlite = new InMemorySQLiteDouble();
    db = new DatabaseClient(sqlite);
    await db.initialize();
  });

  describe('StoreRepository & ProductRepository (Local-First OFFLINE reads & search)', () => {
    it('reads and searches stores by name, code, and zone filtered by owner_user_id while OFFLINE', async () => {
      const storeRepo = new StoreRepository(db);

      await db.runInTransaction(async (tx) => {
        await tx.runAsync(
          'INSERT INTO stores (id, owner_user_id, code, name, address, reference, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ['store-1', USER_CARLOS, 'STR-001', 'Tienda El Progreso', 'Calle 10', null, 'Maria', '555-01', 'Zona Norte', 'ACTIVO', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO stores (id, owner_user_id, code, name, address, reference, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ['store-2', USER_CARLOS, 'STR-002', 'Minimarket La Esquina', 'Carrera 15', null, 'Jorge', '555-02', 'Zona Centro', 'ACTIVO', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO stores (id, owner_user_id, code, name, address, reference, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ['store-3', USER_ELENA, 'STR-003', 'Tienda Progreso Sur', 'Av Sur', null, 'Elena', '555-03', 'Zona Norte', 'ACTIVO', '2026-04-01T10:00:00Z']
        );
      });

      const allCarlos = await storeRepo.list(USER_CARLOS);
      expect(allCarlos).toHaveLength(2);
      expect(allCarlos.map((s) => s.id)).toEqual(['store-2', 'store-1']);

      const byName = await storeRepo.search(USER_CARLOS, 'progreso');
      expect(byName.map((s) => s.id)).toEqual(['store-1']);

      const byCode = await storeRepo.search(USER_CARLOS, 'STR-002');
      expect(byCode.map((s) => s.id)).toEqual(['store-2']);

      const byZone = await storeRepo.search(USER_CARLOS, 'norte');
      expect(byZone.map((s) => s.id)).toEqual(['store-1']);

      const detail = await storeRepo.getById(USER_CARLOS, 'store-3');
      expect(detail).toBeNull();
    });

    it('reads and searches products by name and SKU filtered by owner_user_id while OFFLINE', async () => {
      const productRepo = new ProductRepository(db);

      await db.runInTransaction(async (tx) => {
        await tx.runAsync(
          'INSERT INTO products (id, owner_user_id, sku, name, description, unit, unit_price, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ['prod-1', USER_CARLOS, 'SKU-ARR-001', 'Premium White Rice 5kg', 'Rice bag', 'CAJA x12', 14.5, 'ACTIVO', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO products (id, owner_user_id, sku, name, description, unit, unit_price, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ['prod-2', USER_CARLOS, 'SKU-ACE-002', 'Sunflower Cooking Oil 1L', 'Oil bottle', 'PACK x6', 18.0, 'ACTIVO', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO products (id, owner_user_id, sku, name, description, unit, unit_price, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ['prod-3', USER_ELENA, 'SKU-ARR-999', 'Other User Rice', 'Other', 'UNIDAD', 5.0, 'ACTIVO', '2026-04-01T10:00:00Z']
        );
      });

      const allCarlos = await productRepo.list(USER_CARLOS);
      expect(allCarlos).toHaveLength(2);

      const bySku = await productRepo.search(USER_CARLOS, 'SKU-ACE');
      expect(bySku.map((p) => p.id)).toEqual(['prod-2']);

      const byName = await productRepo.search(USER_CARLOS, 'rice');
      expect(byName.map((p) => p.id)).toEqual(['prod-1']);

      const found = await productRepo.getById(USER_CARLOS, 'prod-1');
      expect(found?.sku).toBe('SKU-ARR-001');
      expect(await productRepo.getById(USER_CARLOS, 'prod-3')).toBeNull();
    });
  });

  describe('OrderRepository & RouteRepository (status summary, filters, detail & stop_order ASC)', () => {
    it('computes operational status summary, filters by status, loads order detail with items/deliveries, and orders route stops by stop_order ASC', async () => {
      const fixtures = createValidRemoteFixtures();
      const httpClient = new HttpClient({
        baseUrl: 'https://api.rutastock.test',
        fetchImpl: createFetchForFixtures(fixtures)
      });
      const connectivity = new ConnectivityAndSyncManager({
        healthProbe: { check: async () => ({ available: true, serverTime: '2026-04-01T12:00:00.000Z' }) },
        now: () => '2026-04-01T12:00:00.000Z'
      });
      const fullSync = new FullSyncService({
        db,
        httpClient,
        connectivityManager: connectivity,
        now: () => '2026-04-01T12:00:00.000Z'
      });

      await fullSync.runFullSync(USER_CARLOS);

      const orderRepo = new OrderRepository(db);
      const routeRepo = new RouteRepository(db);
      const authRepo = new AuthRepository(db, httpClient);

      const localProfile = await authRepo.getLocalProfile(USER_CARLOS);
      expect(localProfile?.email).toBe('carlos.mendoza@rutastock.local');

      const summary = await orderRepo.getOperationalSummary(USER_CARLOS);
      expect(summary).toEqual({
        totalOrders: 3,
        pendingCount: 1,
        deliveredCount: 1,
        notDeliveredCount: 0,
        incidentCount: 1
      });

      const pendingOrders = await orderRepo.listAssigned(USER_CARLOS, 'PENDIENTE');
      expect(pendingOrders.map((o) => o.id)).toEqual(['order-1']);

      const deliveredOrders = await orderRepo.listAssigned(USER_CARLOS, 'ENTREGADO');
      expect(deliveredOrders.map((o) => o.id)).toEqual(['order-2']);

      const incidentOrders = await orderRepo.listAssigned(USER_CARLOS, 'INCIDENCIA');
      expect(incidentOrders.map((o) => o.id)).toEqual(['order-3']);

      const orderDetail = await orderRepo.getById(USER_CARLOS, 'order-2');
      expect(orderDetail).not.toBeNull();
      expect(orderDetail?.store?.id).toBe('store-2');
      expect(orderDetail?.items).toHaveLength(1);
      expect(orderDetail?.items[0].productSku).toBe('SKU-ACE-002');
      expect(orderDetail?.deliveries).toHaveLength(1);
      expect(orderDetail?.deliveries[0].idempotencyKey).toBe('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

      const currentRoute = await routeRepo.getCurrentRoute(USER_CARLOS);
      expect(currentRoute).not.toBeNull();
      expect(currentRoute?.stops.map((s) => s.stopOrder)).toEqual([1, 2]);
      expect(currentRoute?.stops.map((s) => s.id)).toEqual(['stop-1', 'stop-2']);
    });
  });

  describe('DeliveryRepository (UUID v4 idempotencyKey & strict online confirmation RF11/P06)', () => {
    async function seedInitialSnapshot() {
      const fixtures = createValidRemoteFixtures();
      const syncHttp = new HttpClient({
        baseUrl: 'https://api.rutastock.test',
        fetchImpl: createFetchForFixtures(fixtures)
      });
      const connectivity = new ConnectivityAndSyncManager({
        healthProbe: { check: async () => ({ available: true, serverTime: '2026-04-01T12:00:00.000Z' }) },
        now: () => '2026-04-01T12:00:00.000Z'
      });
      const fullSync = new FullSyncService({
        db,
        httpClient: syncHttp,
        connectivityManager: connectivity,
        now: () => '2026-04-01T12:00:00.000Z'
      });
      await fullSync.runFullSync(USER_CARLOS);
      return connectivity;
    }

    it('defaults ENABLE_OFFLINE_WRITE_QUEUE to false with NoopPendingOperationQueue', async () => {
      expect(ENABLE_OFFLINE_WRITE_QUEUE).toBe(false);
      const queue = new NoopPendingOperationQueue();
      expect(queue.enabled).toBe(false);
      expect(await queue.listPending(USER_CARLOS)).toEqual([]);
    });

    it('sends UUID v4 idempotencyKey to POST /api/deliveries and updates orders, route_stops, and deliveries ONLY after HTTP 201', async () => {
      const connectivity = await seedInitialSnapshot();
      const captured: { body: Record<string, unknown> | null } = { body: null };

      const deliveryFetch = jest.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
        const parsed = JSON.parse(String(init?.body)) as Record<string, unknown>;
        captured.body = parsed;
        return jsonResponse(
          {
            idempotentReplay: false,
            delivery: {
              id: 'deliv-confirmed-1',
              idempotencyKey: parsed.idempotencyKey,
              orderId: 'order-1',
              routeStopId: 'stop-1',
              driverId: USER_CARLOS,
              result: 'ENTREGADO',
              recipientName: 'Maria Gomez',
              notes: 'Delivered at front counter',
              recordedAt: parsed.recordedAt,
              confirmedAt: '2026-04-01T14:30:02.000Z'
            },
            updatedOrder: {
              id: 'order-1',
              status: 'ENTREGADO',
              updatedAt: '2026-04-01T14:30:02.000Z'
            },
            updatedRouteStop: {
              id: 'stop-1',
              visitStatus: 'VISITADA',
              visitedAt: '2026-04-01T14:30:02.000Z'
            }
          },
          201
        );
      }) as unknown as typeof fetch;

      const httpClient = new HttpClient({
        baseUrl: 'https://api.rutastock.test',
        fetchImpl: deliveryFetch
      });

      const deliveryRepo = new DeliveryRepository({
        db,
        httpClient,
        connectivityManager: connectivity,
        now: () => '2026-04-01T14:30:00.000Z'
      });

      const response = await deliveryRepo.confirmDelivery(USER_CARLOS, {
        orderId: 'order-1',
        routeStopId: 'stop-1',
        result: 'ENTREGADO',
        recipientName: 'Maria Gomez',
        notes: 'Delivered at front counter'
      });

      expect(captured.body).not.toBeNull();
      expect(String(captured.body?.idempotencyKey)).toMatch(UUID_V4_REGEX);
      expect(response.delivery.id).toBe('deliv-confirmed-1');

      const orderRepo = new OrderRepository(db);
      const updatedOrder = await orderRepo.getById(USER_CARLOS, 'order-1');
      expect(updatedOrder?.status).toBe('ENTREGADO');
      expect(updatedOrder?.syncOrigin).toBe('SERVER_CONFIRMED');
      expect(updatedOrder?.deliveries).toHaveLength(1);
      expect(updatedOrder?.deliveries[0].idempotencyKey).toBe(captured.body?.idempotencyKey);

      const routeRepo = new RouteRepository(db);
      const updatedRoute = await routeRepo.getCurrentRoute(USER_CARLOS);
      const stop1 = updatedRoute?.stops.find((s) => s.id === 'stop-1');
      expect(stop1?.visitStatus).toBe('VISITADA');
      expect(stop1?.visitedAt).toBe('2026-04-01T14:30:02.000Z');
    });

    it('rejects delivery confirmation in OFFLINE state without calling HTTP or mutating PENDIENTE order (RF11, P06)', async () => {
      await seedInitialSnapshot();
      const offlineConnectivity = new ConnectivityAndSyncManager({
        healthProbe: { check: async () => ({ available: false }) }
      });
      const deliveryFetch = jest.fn() as unknown as typeof fetch;
      const httpClient = new HttpClient({
        baseUrl: 'https://api.rutastock.test',
        fetchImpl: deliveryFetch
      });

      const deliveryRepo = new DeliveryRepository({
        db,
        httpClient,
        connectivityManager: offlineConnectivity
      });

      await expect(
        deliveryRepo.confirmDelivery(USER_CARLOS, {
          orderId: 'order-1',
          routeStopId: 'stop-1',
          result: 'ENTREGADO',
          recipientName: 'Maria Gomez'
        })
      ).rejects.toBeInstanceOf(NetworkOfflineError);

      expect(deliveryFetch).not.toHaveBeenCalled();

      const orderRepo = new OrderRepository(db);
      const order = await orderRepo.getById(USER_CARLOS, 'order-1');
      expect(order?.status).toBe('PENDIENTE');
      expect(order?.deliveries).toHaveLength(0);
    });

    it('rejects delivery confirmation in BACKEND_UNAVAILABLE or HTTP 503/timeout and preserves PENDIENTE status', async () => {
      const connectivity = await seedInitialSnapshot();
      const failingFetch = jest.fn(async () => jsonResponse({ message: 'Service Unavailable' }, 503)) as unknown as typeof fetch;
      const httpClient = new HttpClient({
        baseUrl: 'https://api.rutastock.test',
        fetchImpl: failingFetch
      });

      const deliveryRepo = new DeliveryRepository({
        db,
        httpClient,
        connectivityManager: connectivity
      });

      await expect(
        deliveryRepo.confirmDelivery(USER_CARLOS, {
          orderId: 'order-1',
          routeStopId: 'stop-1',
          result: 'ENTREGADO',
          recipientName: 'Maria Gomez'
        })
      ).rejects.toBeInstanceOf(BackendUnavailableError);

      expect(connectivity.getState()).toBe('BACKEND_UNAVAILABLE');

      const orderRepo = new OrderRepository(db);
      const order = await orderRepo.getById(USER_CARLOS, 'order-1');
      expect(order?.status).toBe('PENDIENTE');
      expect(order?.deliveries).toHaveLength(0);

      // Subsequent call while BACKEND_UNAVAILABLE must also reject immediately without HTTP call
      (failingFetch as unknown as jest.Mock).mockClear();
      await expect(
        deliveryRepo.confirmDelivery(USER_CARLOS, {
          orderId: 'order-1',
          routeStopId: 'stop-1',
          result: 'ENTREGADO',
          recipientName: 'Maria Gomez'
        })
      ).rejects.toBeInstanceOf(BackendUnavailableError);
      expect(failingFetch).not.toHaveBeenCalled();
    });

    it('preserves PENDIENTE status when POST /api/deliveries times out', async () => {
      const connectivity = await seedInitialSnapshot();
      const timeoutFetch = jest.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
        });
      }) as unknown as typeof fetch;

      const httpClient = new HttpClient({
        baseUrl: 'https://api.rutastock.test',
        fetchImpl: timeoutFetch,
        defaultTimeoutMs: 25
      });

      const deliveryRepo = new DeliveryRepository({
        db,
        httpClient,
        connectivityManager: connectivity
      });

      await expect(
        deliveryRepo.confirmDelivery(USER_CARLOS, {
          orderId: 'order-1',
          routeStopId: 'stop-1',
          result: 'ENTREGADO',
          recipientName: 'Maria Gomez'
        })
      ).rejects.toBeInstanceOf(TimeoutError);

      expect(connectivity.getState()).toBe('BACKEND_UNAVAILABLE');
      const orderRepo = new OrderRepository(db);
      expect((await orderRepo.getById(USER_CARLOS, 'order-1'))?.status).toBe('PENDIENTE');
    });
  });

  describe('FullSyncService (parallel fetch, pre-SQL validation, atomic COMMIT & ROLLBACK RNF08)', () => {
    it('commits full snapshot atomically and updates sync_metadata.last_sync_at', async () => {
      const fixtures = createValidRemoteFixtures();
      const fetchMock = createFetchForFixtures(fixtures);
      const httpClient = new HttpClient({
        baseUrl: 'https://api.rutastock.test',
        fetchImpl: fetchMock
      });
      const connectivity = new ConnectivityAndSyncManager({
        healthProbe: { check: async () => ({ available: true, serverTime: '2026-04-01T12:00:00.000Z' }) },
        now: () => '2026-04-01T12:00:00.000Z'
      });

      const fullSync = new FullSyncService({
        db,
        httpClient,
        connectivityManager: connectivity,
        now: () => '2026-04-01T12:00:00.000Z'
      });

      const result = await fullSync.runFullSync(USER_CARLOS);

      expect(result).toEqual({
        syncedAt: '2026-04-01T12:00:00.000Z',
        storesCount: 2,
        productsCount: 2,
        ordersCount: 3,
        stopsCount: 2
      });
      expect(connectivity.getState()).toBe('ONLINE');

      const metadata = await fullSync.getSyncMetadata(USER_CARLOS);
      expect(metadata?.lastSyncAt).toBe('2026-04-01T12:00:00.000Z');
      expect(metadata?.lastStatus).toBe('SUCCESS');
    });

    it('rejects malformed payload BEFORE opening SQLite transaction and preserves previous snapshot and last_sync_at (T1)', async () => {
      const t1 = '2026-04-01T10:00:00.000Z';
      const initialFixtures = createValidRemoteFixtures({ storeName: 'Snapshot T1 Store' });
      const connectivity = new ConnectivityAndSyncManager({
        healthProbe: { check: async () => ({ available: true, serverTime: t1 }) },
        now: () => t1
      });

      const initialSync = new FullSyncService({
        db,
        httpClient: new HttpClient({
          baseUrl: 'https://api.rutastock.test',
          fetchImpl: createFetchForFixtures(initialFixtures)
        }),
        connectivityManager: connectivity,
        now: () => t1
      });
      await initialSync.runFullSync(USER_CARLOS);

      const statementsBeforeCorruptSync = sqlite.executedStatements.length;

      const corruptFetch = jest.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/stores')) {
          return jsonResponse([{ id: 'broken-store' }]); // Missing required fields
        }
        return createFetchForFixtures(initialFixtures)(input);
      }) as unknown as typeof fetch;

      const corruptSync = new FullSyncService({
        db,
        httpClient: new HttpClient({
          baseUrl: 'https://api.rutastock.test',
          fetchImpl: corruptFetch
        }),
        connectivityManager: connectivity,
        now: () => '2026-04-01T12:30:00.000Z'
      });

      await expect(corruptSync.runFullSync(USER_CARLOS)).rejects.toBeInstanceOf(MalformedPayloadError);

      expect(connectivity.getState()).toBe('SYNC_ERROR');
      const statementsAfter = sqlite.executedStatements.slice(statementsBeforeCorruptSync);
      expect(statementsAfter.some((s) => /^BEGIN\s+IMMEDIATE/i.test(s))).toBe(false);

      const storeRepo = new StoreRepository(db);
      const preservedStore = await storeRepo.getById(USER_CARLOS, 'store-1');
      expect(preservedStore?.name).toBe('Snapshot T1 Store');

      const metadata = await corruptSync.getSyncMetadata(USER_CARLOS);
      expect(metadata?.lastSyncAt).toBe(t1);
    });

    it('rolls back SQLite transaction on mid-write failure, transitions to SYNC_ERROR, and preserves prior snapshot and last_sync_at (T1)', async () => {
      const t1 = '2026-04-01T10:00:00.000Z';
      const initialFixtures = createValidRemoteFixtures({ storeName: 'Snapshot T1 Store' });
      const connectivity = new ConnectivityAndSyncManager({
        healthProbe: { check: async () => ({ available: true, serverTime: t1 }) },
        now: () => t1
      });

      const initialSync = new FullSyncService({
        db,
        httpClient: new HttpClient({
          baseUrl: 'https://api.rutastock.test',
          fetchImpl: createFetchForFixtures(initialFixtures)
        }),
        connectivityManager: connectivity,
        now: () => t1
      });
      await initialSync.runFullSync(USER_CARLOS);

      const t2Fixtures = createValidRemoteFixtures({ storeName: 'Updated T2 Store' });
      const t2Sync = new FullSyncService({
        db,
        httpClient: new HttpClient({
          baseUrl: 'https://api.rutastock.test',
          fetchImpl: createFetchForFixtures(t2Fixtures)
        }),
        connectivityManager: connectivity,
        now: () => '2026-04-01T13:00:00.000Z'
      });

      sqlite.failOnInsertTable = 'orders';

      await expect(t2Sync.runFullSync(USER_CARLOS)).rejects.toThrow(
        'Simulated SQLite failure inserting into orders'
      );

      expect(sqlite.inTransaction).toBe(false);
      expect(sqlite.executedStatements).toContain('ROLLBACK');
      expect(connectivity.getState()).toBe('SYNC_ERROR');

      const storeRepo = new StoreRepository(db);
      expect((await storeRepo.getById(USER_CARLOS, 'store-1'))?.name).toBe('Snapshot T1 Store');

      const metadata = await t2Sync.getSyncMetadata(USER_CARLOS);
      expect(metadata?.lastSyncAt).toBe(t1);
    });

    it('preserves prior snapshot and last_sync_at (T1) when a remote endpoint returns HTTP 500', async () => {
      const t1 = '2026-04-01T10:00:00.000Z';
      const initialFixtures = createValidRemoteFixtures({ storeName: 'Snapshot T1 Store' });
      const connectivity = new ConnectivityAndSyncManager({
        healthProbe: { check: async () => ({ available: true, serverTime: t1 }) },
        now: () => t1
      });

      const initialSync = new FullSyncService({
        db,
        httpClient: new HttpClient({
          baseUrl: 'https://api.rutastock.test',
          fetchImpl: createFetchForFixtures(initialFixtures)
        }),
        connectivityManager: connectivity,
        now: () => t1
      });
      await initialSync.runFullSync(USER_CARLOS);

      const errorFetch = jest.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/orders/assigned')) {
          return jsonResponse({ message: 'Internal Server Error' }, 500);
        }
        return createFetchForFixtures(initialFixtures)(input);
      }) as unknown as typeof fetch;

      const failingSync = new FullSyncService({
        db,
        httpClient: new HttpClient({
          baseUrl: 'https://api.rutastock.test',
          fetchImpl: errorFetch
        }),
        connectivityManager: connectivity,
        now: () => '2026-04-01T14:00:00.000Z'
      });

      await expect(failingSync.runFullSync(USER_CARLOS)).rejects.toThrow();
      expect(connectivity.getState()).toBe('SYNC_ERROR');

      const storeRepo = new StoreRepository(db);
      expect((await storeRepo.getById(USER_CARLOS, 'store-1'))?.name).toBe('Snapshot T1 Store');

      const metadata = await failingSync.getSyncMetadata(USER_CARLOS);
      expect(metadata?.lastSyncAt).toBe(t1);
    });
  });
});
