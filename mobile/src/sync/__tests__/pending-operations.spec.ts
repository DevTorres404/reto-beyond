import { DatabaseClient } from '../../database/DatabaseClient';
import { DeliveryRepository } from '../../repositories/DeliveryRepository';
import { OrderRepository } from '../../repositories/OrderRepository';
import {
  BackendUnavailableError,
  HttpClient,
  NetworkOfflineError
} from '../../services/http/HttpClient';
import { ConnectivityAndSyncManager } from '../ConnectivityAndSyncManager';
import { PendingOperationFlushService } from '../PendingOperationFlushService';
import { SqlitePendingOperationQueue } from '../SqlitePendingOperationQueue';
import { InMemorySQLiteDouble } from '../../../test/InMemorySQLiteDouble';

const USER_CARLOS = '11111111-1111-4111-8111-111111111111';
const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
    json: async () => body
  } as unknown as Response;
}

async function createTestDb(sqlite: InMemorySQLiteDouble): Promise<DatabaseClient> {
  const db = new DatabaseClient(sqlite);
  await db.initialize();
  return db;
}

async function seedOrderAndRoute(db: DatabaseClient, orderId: string, orderNumber: string, routeStopId: string) {
  await db.runInTransaction(async (tx) => {
    await tx.runAsync(
      "INSERT OR REPLACE INTO stores (id, owner_user_id, code, name, address, reference, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVO', ?)",
      [
        'store-1',
        USER_CARLOS,
        'STR-001',
        'Tienda El Progreso',
        'Calle 10 #25-40',
        null,
        'Maria Gomez',
        '+57 310 555 0101',
        'Zona Norte',
        '2026-04-01T08:00:00.000Z'
      ]
    );
    await tx.runAsync(
      "INSERT OR REPLACE INTO orders (id, owner_user_id, order_number, store_id, store_name, scheduled_date, status, total_amount, notes, sync_origin, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'PENDIENTE', ?, ?, 'SERVER_CONFIRMED', ?)",
      [
        orderId,
        USER_CARLOS,
        orderNumber,
        'store-1',
        'Tienda El Progreso',
        '2026-04-01',
        58.0,
        'Deliver before noon',
        '2026-04-01T08:00:00.000Z'
      ]
    );
    await tx.runAsync(
      "INSERT OR REPLACE INTO routes (id, owner_user_id, code, name, route_date, status, updated_at) VALUES (?, ?, ?, ?, ?, 'EN_PROGRESO', ?)",
      [
        'route-1',
        USER_CARLOS,
        'RT-001',
        'Ruta Norte',
        '2026-04-01',
        '2026-04-01T08:00:00.000Z'
      ]
    );
    await tx.runAsync(
      "INSERT OR REPLACE INTO route_stops (id, owner_user_id, route_id, store_id, store_name, store_address, order_id, order_number, order_status, stop_order, visit_status, visit_notes, visited_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDIENTE', ?, 'PENDIENTE', NULL, NULL, ?)",
      [
        routeStopId,
        USER_CARLOS,
        'route-1',
        'store-1',
        'Tienda El Progreso',
        'Calle 10 #25-40',
        orderId,
        orderNumber,
        1,
        '2026-04-01T08:00:00.000Z'
      ]
    );
  });
}

describe('Level 3 Offline Write Queue & FIFO Flush (16.2, 16.3)', () => {
  it('persists offline delivery in pending_operations with UUID v4 client_operation_id, status PENDIENTE, and orders.sync_origin=LOCAL_PENDING without confirming order (16.2, RNF08)', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const db = await createTestDb(sqlite);
    await seedOrderAndRoute(db, 'order-1', 'ORD-2026-0001', 'stop-1');

    let tick = 0;
    const timestamps = ['2026-04-01T09:00:00.000Z', '2026-04-01T09:00:01.000Z'];
    const queue = new SqlitePendingOperationQueue({
      db,
      now: () => timestamps[tick++] ?? '2026-04-01T09:00:05.000Z'
    });

    const httpClient = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      fetchImpl: jest.fn() as unknown as typeof fetch
    });
    const connectivityManager = new ConnectivityAndSyncManager({
      healthProbe: { check: jest.fn(async () => ({ available: false })) }
    });

    const deliveryRepo = new DeliveryRepository({
      db,
      httpClient,
      connectivityManager,
      pendingQueue: queue,
      now: () => '2026-04-01T09:00:00.000Z'
    });

    const submission = await deliveryRepo.submitDelivery(USER_CARLOS, {
      orderId: 'order-1',
      routeStopId: 'stop-1',
      result: 'ENTREGADO',
      recipientName: 'Maria Gomez',
      notes: 'Stored offline'
    });

    expect(submission.mode).toBe('QUEUED_OFFLINE');
    if (submission.mode !== 'QUEUED_OFFLINE') {
      throw new Error('Expected QUEUED_OFFLINE result');
    }

    expect(submission.operation.clientOperationId).toMatch(UUID_V4_REGEX);
    expect(submission.operation.status).toBe('PENDIENTE');
    expect(submission.operation.ownerUserId).toBe(USER_CARLOS);
    expect(submission.operation.entityId).toBe('order-1');

    const payload = JSON.parse(submission.operation.payloadJson) as Record<string, unknown>;
    expect(payload.idempotencyKey).toBe(submission.operation.clientOperationId);
    expect(payload.orderId).toBe('order-1');
    expect(payload.result).toBe('ENTREGADO');

    // Simulate app restart by instantiating fresh DatabaseClient, Queue, and OrderRepository over same SQLite store
    const restartedDb = await createTestDb(sqlite);
    const restartedQueue = new SqlitePendingOperationQueue({ db: restartedDb });
    const restartedOrders = new OrderRepository(restartedDb);

    const persistedOps = await restartedQueue.listPending(USER_CARLOS);
    expect(persistedOps).toHaveLength(1);
    expect(persistedOps[0].clientOperationId).toBe(submission.operation.clientOperationId);
    expect(persistedOps[0].status).toBe('PENDIENTE');

    const persistedOrder = await restartedOrders.getById(USER_CARLOS, 'order-1');
    expect(persistedOrder).not.toBeNull();
    expect(persistedOrder?.status).toBe('PENDIENTE');
    expect(persistedOrder?.syncOrigin).toBe('LOCAL_PENDING');
    expect(persistedOrder?.deliveries).toHaveLength(0);
  });

  it('still rejects offline delivery when offline write queue is disabled (default RF11)', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const db = await createTestDb(sqlite);
    await seedOrderAndRoute(db, 'order-1', 'ORD-2026-0001', 'stop-1');

    const httpClient = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      fetchImpl: jest.fn() as unknown as typeof fetch
    });
    const connectivityManager = new ConnectivityAndSyncManager({
      healthProbe: { check: jest.fn(async () => ({ available: false })) }
    });

    const deliveryRepo = new DeliveryRepository({
      db,
      httpClient,
      connectivityManager,
      enableOfflineWriteQueue: false
    });

    await expect(
      deliveryRepo.submitDelivery(USER_CARLOS, {
        orderId: 'order-1',
        result: 'ENTREGADO',
        recipientName: 'Maria Gomez'
      })
    ).rejects.toThrow(NetworkOfflineError);

    expect(sqlite.getRows('pending_operations')).toHaveLength(0);
  });

  it('flushes queued operations in FIFO order (created_at ASC), handles HTTP 201 and 200 idempotent replay, and updates local tables (16.3)', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const db = await createTestDb(sqlite);
    await seedOrderAndRoute(db, 'order-1', 'ORD-2026-0001', 'stop-1');
    await seedOrderAndRoute(db, 'order-2', 'ORD-2026-0002', 'stop-2');

    const timestamps = [
      '2026-04-01T09:00:00.000Z',
      '2026-04-01T09:05:00.000Z',
      '2026-04-01T09:10:00.000Z',
      '2026-04-01T09:15:00.000Z'
    ];
    let tsIndex = 0;
    const queue = new SqlitePendingOperationQueue({
      db,
      now: () => timestamps[tsIndex++] ?? '2026-04-01T09:20:00.000Z'
    });

    const op1Id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const op2Id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    await queue.enqueue({
      clientOperationId: op1Id,
      ownerUserId: USER_CARLOS,
      operationType: 'CREATE_DELIVERY',
      entityId: 'order-1',
      payloadJson: JSON.stringify({
        idempotencyKey: op1Id,
        orderId: 'order-1',
        routeStopId: 'stop-1',
        result: 'ENTREGADO',
        recipientName: 'Maria Gomez',
        recordedAt: '2026-04-01T09:00:00.000Z'
      })
    });

    await queue.enqueue({
      clientOperationId: op2Id,
      ownerUserId: USER_CARLOS,
      operationType: 'CREATE_DELIVERY',
      entityId: 'order-2',
      payloadJson: JSON.stringify({
        idempotencyKey: op2Id,
        orderId: 'order-2',
        routeStopId: 'stop-2',
        result: 'INCIDENCIA',
        notes: 'Store closed',
        recordedAt: '2026-04-01T09:05:00.000Z'
      })
    });

    const sentKeys: string[] = [];
    const fetchMock = jest.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        idempotencyKey: string;
        orderId: string;
        routeStopId?: string;
        result: 'ENTREGADO' | 'NO_ENTREGADO' | 'INCIDENCIA';
        recipientName?: string;
        notes?: string;
        recordedAt: string;
      };
      sentKeys.push(body.idempotencyKey);

      const isReplay = body.idempotencyKey === op2Id;
      return jsonResponse(
        {
          idempotentReplay: isReplay,
          delivery: {
            id: `del-${body.orderId}`,
            idempotencyKey: body.idempotencyKey,
            orderId: body.orderId,
            routeStopId: body.routeStopId ?? null,
            driverId: USER_CARLOS,
            result: body.result,
            recipientName: body.recipientName ?? null,
            notes: body.notes ?? null,
            recordedAt: body.recordedAt,
            confirmedAt: '2026-04-01T09:30:00.000Z'
          },
          updatedOrder: {
            id: body.orderId,
            status: body.result,
            updatedAt: '2026-04-01T09:30:00.000Z'
          },
          updatedRouteStop: body.routeStopId
            ? {
                id: body.routeStopId,
                visitStatus: 'VISITADA',
                visitedAt: '2026-04-01T09:30:00.000Z'
              }
            : null
        },
        isReplay ? 200 : 201
      );
    });

    const httpClient = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    const flushService = new PendingOperationFlushService({
      db,
      httpClient,
      queue,
      now: () => '2026-04-01T09:30:00.000Z'
    });

    const flushResult = await flushService.flush(USER_CARLOS);

    expect(sentKeys).toEqual([op1Id, op2Id]);
    expect(flushResult).toEqual({
      processedCount: 2,
      syncedCount: 2,
      conflictCount: 0,
      errorCount: 0,
      skippedOffline: false
    });

    const pendingRemaining = await queue.listPending(USER_CARLOS);
    expect(pendingRemaining).toHaveLength(0);

    const allOps = await queue.listAll(USER_CARLOS);
    expect(allOps.map((op) => op.status)).toEqual(['SINCRONIZADA', 'SINCRONIZADA']);

    const orderRepo = new OrderRepository(db);
    const order1 = await orderRepo.getById(USER_CARLOS, 'order-1');
    const order2 = await orderRepo.getById(USER_CARLOS, 'order-2');
    expect(order1?.status).toBe('ENTREGADO');
    expect(order1?.syncOrigin).toBe('SERVER_CONFIRMED');
    expect(order1?.deliveries).toHaveLength(1);
    expect(order2?.status).toBe('INCIDENCIA');
    expect(order2?.syncOrigin).toBe('SERVER_CONFIRMED');

    const stops = sqlite.getRows('route_stops');
    expect(stops.find((s) => s.id === 'stop-1')?.visit_status).toBe('VISITADA');
    expect(stops.find((s) => s.id === 'stop-2')?.visit_status).toBe('VISITADA');
  });

  it('marks operation as CONFLICTO with visible last_error on HTTP 409 without silent overwrite (16.3)', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const db = await createTestDb(sqlite);
    await seedOrderAndRoute(db, 'order-1', 'ORD-2026-0001', 'stop-1');

    const queue = new SqlitePendingOperationQueue({
      db,
      now: () => '2026-04-01T09:00:00.000Z'
    });

    const opId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    await queue.enqueue({
      clientOperationId: opId,
      ownerUserId: USER_CARLOS,
      operationType: 'CREATE_DELIVERY',
      entityId: 'order-1',
      payloadJson: JSON.stringify({
        idempotencyKey: opId,
        orderId: 'order-1',
        routeStopId: 'stop-1',
        result: 'ENTREGADO',
        recipientName: 'Maria Gomez',
        recordedAt: '2026-04-01T09:00:00.000Z'
      })
    });

    const fetchMock = jest.fn(async () =>
      jsonResponse(
        {
          code: 'DELIVERY_CONFLICT',
          message: 'Order already closed by another operation'
        },
        409
      )
    );

    const httpClient = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    const flushService = new PendingOperationFlushService({
      db,
      httpClient,
      queue,
      now: () => '2026-04-01T09:35:00.000Z'
    });

    const result = await flushService.flush(USER_CARLOS);
    expect(result).toEqual({
      processedCount: 1,
      syncedCount: 0,
      conflictCount: 1,
      errorCount: 0,
      skippedOffline: false
    });

    const allOps = await queue.listAll(USER_CARLOS);
    expect(allOps).toHaveLength(1);
    expect(allOps[0].status).toBe('CONFLICTO');
    expect(allOps[0].lastError).toBe('Order already closed by another operation');
    expect(allOps[0].retryCount).toBe(1);

    // Order must NOT be silently overwritten to ENTREGADO
    const orderRepo = new OrderRepository(db);
    const order = await orderRepo.getById(USER_CARLOS, 'order-1');
    expect(order?.status).toBe('PENDIENTE');
    expect(order?.deliveries).toHaveLength(0);
  });

  it('queues offline delivery when backend becomes unavailable mid-request if queue is enabled', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const db = await createTestDb(sqlite);
    await seedOrderAndRoute(db, 'order-1', 'ORD-2026-0001', 'stop-1');

    const queue = new SqlitePendingOperationQueue({
      db,
      now: () => '2026-04-01T09:00:00.000Z'
    });
    const fetchMock = jest.fn(async () => jsonResponse({ message: 'Service Unavailable' }, 503));
    const httpClient = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      fetchImpl: fetchMock as unknown as typeof fetch
    });
    const connectivityManager = {
      getState: jest.fn(() => 'ONLINE' as const),
      markBackendUnavailable: jest.fn()
    };

    const deliveryRepo = new DeliveryRepository({
      db,
      httpClient,
      connectivityManager,
      pendingQueue: queue
    });

    const result = await deliveryRepo.submitDelivery(USER_CARLOS, {
      orderId: 'order-1',
      result: 'ENTREGADO',
      recipientName: 'Maria Gomez'
    });

    expect(result.mode).toBe('QUEUED_OFFLINE');
    expect(connectivityManager.markBackendUnavailable).toHaveBeenCalledTimes(1);
    const pending = await queue.listPending(USER_CARLOS);
    expect(pending).toHaveLength(1);
    expect(pending[0].status).toBe('PENDIENTE');
  });

  it('stops flushing cleanly without losing queued operations if backend goes unavailable during flush', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const db = await createTestDb(sqlite);
    await seedOrderAndRoute(db, 'order-1', 'ORD-2026-0001', 'stop-1');

    const queue = new SqlitePendingOperationQueue({
      db,
      now: () => '2026-04-01T09:00:00.000Z'
    });

    const opId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    await queue.enqueue({
      clientOperationId: opId,
      ownerUserId: USER_CARLOS,
      operationType: 'CREATE_DELIVERY',
      entityId: 'order-1',
      payloadJson: JSON.stringify({
        idempotencyKey: opId,
        orderId: 'order-1',
        result: 'ENTREGADO',
        recipientName: 'Maria Gomez',
        recordedAt: '2026-04-01T09:00:00.000Z'
      })
    });

    const httpClient = {
      post: jest.fn(async () => {
        throw new BackendUnavailableError('Backend down');
      })
    } as unknown as HttpClient;

    const flushService = new PendingOperationFlushService({
      db,
      httpClient,
      queue
    });

    const result = await flushService.flush(USER_CARLOS);
    expect(result.skippedOffline).toBe(true);
    expect(result.syncedCount).toBe(0);

    const pending = await queue.listPending(USER_CARLOS);
    expect(pending).toHaveLength(1);
    expect(pending[0].status).toBe('PENDIENTE');
  });
});
