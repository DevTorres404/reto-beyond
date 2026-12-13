import { DatabaseClient } from '../../database/DatabaseClient';
import { UserPurgeDao } from '../../database/UserPurgeDao';
import { AuthRepository } from '../../repositories/AuthRepository';
import type {
  AuthenticatedUserDto,
  CurrentRouteResponseDto,
  LoginResponseDto,
  OrderResponseDto,
  ProductResponseDto,
  StoreResponseDto
} from '../../repositories/types';
import {
  DEFAULT_LOGOUT_TIMEOUT_MS,
  HttpClient,
  NetworkOfflineError,
  TimeoutError
} from '../../services/http/HttpClient';
import { SessionVault } from '../../services/security/SessionVault';
import { ConnectivityAndSyncManager } from '../../sync/ConnectivityAndSyncManager';
import { FullSyncService } from '../../sync/FullSyncService';
import { InMemorySQLiteDouble } from '../../../test/InMemorySQLiteDouble';
import { BootstrapSessionUseCase } from '../auth/BootstrapSessionUseCase';
import { LoginAndBootstrapUseCase } from '../auth/LoginAndBootstrapUseCase';
import { invalidateSession, LogoutUseCase } from '../auth/LogoutUseCase';

const USER_A: AuthenticatedUserDto = {
  id: 'user-carlos',
  email: 'carlos.mendoza@rutastock.local',
  fullName: 'Carlos Mendoza',
  phone: '+573001112233',
  role: 'REPARTIDOR'
};

const USER_B: AuthenticatedUserDto = {
  id: 'user-elena',
  email: 'elena.vasquez@rutastock.local',
  fullName: 'Elena Vasquez',
  phone: '+573004445566',
  role: 'REPARTIDOR'
};

function createJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
    json: async () => body
  } as unknown as Response;
}

function createSamplePayloads(user: AuthenticatedUserDto) {
  const stores: StoreResponseDto[] = [
    {
      id: `store-${user.id}`,
      code: 'STR-001',
      name: 'Tienda Central',
      address: 'Calle 10 #20-30',
      reference: 'Esquina norte',
      contactName: 'Maria Lopez',
      contactPhone: '+573009998877',
      zone: 'Norte',
      status: 'ACTIVO',
      updatedAt: '2026-04-15T10:00:00.000Z'
    }
  ];

  const products: ProductResponseDto[] = [
    {
      id: `prod-${user.id}`,
      sku: 'SKU-001',
      name: 'Agua 600ml',
      description: 'Botella sin gas',
      unit: 'Caja x24',
      unitPrice: 18500,
      status: 'ACTIVO',
      updatedAt: '2026-04-15T10:00:00.000Z'
    }
  ];

  const orders: OrderResponseDto[] = [
    {
      id: `order-${user.id}`,
      orderNumber: 'ORD-1001',
      storeId: stores[0].id,
      assignedDriverId: user.id,
      scheduledDate: '2026-04-15',
      status: 'PENDIENTE',
      totalAmount: 37000,
      notes: 'Entregar antes de mediodia',
      updatedAt: '2026-04-15T10:00:00.000Z',
      store: {
        id: stores[0].id,
        code: stores[0].code,
        name: stores[0].name,
        address: stores[0].address,
        zone: stores[0].zone,
        contactName: stores[0].contactName,
        contactPhone: stores[0].contactPhone
      },
      items: [
        {
          id: `item-${user.id}`,
          orderId: `order-${user.id}`,
          productId: products[0].id,
          productSku: products[0].sku,
          productName: products[0].name,
          productUnit: products[0].unit,
          quantity: 2,
          unitPrice: 18500,
          lineSubtotal: 37000
        }
      ],
      deliveries: []
    }
  ];

  const route: CurrentRouteResponseDto = {
    id: `route-${user.id}`,
    code: 'RT-01',
    name: 'Ruta Norte',
    driverId: user.id,
    routeDate: '2026-04-15',
    status: 'EN_PROGRESO',
    updatedAt: '2026-04-15T10:00:00.000Z',
    stops: [
      {
        id: `stop-${user.id}`,
        routeId: `route-${user.id}`,
        storeId: stores[0].id,
        orderId: orders[0].id,
        stopOrder: 1,
        visitStatus: 'PENDIENTE',
        visitNotes: null,
        visitedAt: null,
        updatedAt: '2026-04-15T10:00:00.000Z',
        store: {
          id: stores[0].id,
          code: stores[0].code,
          name: stores[0].name,
          address: stores[0].address,
          zone: stores[0].zone
        },
        order: {
          id: orders[0].id,
          orderNumber: orders[0].orderNumber,
          status: orders[0].status
        }
      }
    ]
  };

  return { stores, products, orders, route };
}

async function createTestHarness(fetchImpl: jest.Mock) {
  const sqlite = new InMemorySQLiteDouble();
  const db = new DatabaseClient(sqlite);
  await db.initialize();

  const sessionVault = new SessionVault();
  const userPurgeDao = new UserPurgeDao(db);

  const httpClient = new HttpClient({
    baseUrl: 'https://api.rutastock.local',
    tokenProvider: sessionVault,
    fetchImpl
  });

  const connectivityManager = new ConnectivityAndSyncManager({
    healthProbe: {
      check: jest.fn(async () => ({ available: true, serverTime: '2026-04-15T10:00:00.000Z' }))
    },
    now: () => '2026-04-15T10:05:00.000Z'
  });

  const authRepository = new AuthRepository(db, httpClient);
  const fullSyncService = new FullSyncService({
    db,
    httpClient,
    connectivityManager,
    now: () => '2026-04-15T10:05:00.000Z'
  });

  return {
    sqlite,
    db,
    sessionVault,
    userPurgeDao,
    httpClient,
    connectivityManager,
    authRepository,
    fullSyncService
  };
}

describe('Auth & Session Use Cases (Fase 12)', () => {
  describe('LoginAndBootstrapUseCase', () => {
    it('authenticates, stores session in SessionVault, runs initial full sync, marks initialSyncCompleted, and updates connectivity to ONLINE', async () => {
      const payloads = createSamplePayloads(USER_A);
      const loginResponse: LoginResponseDto = {
        accessToken: 'jwt-carlos-token',
        tokenType: 'Bearer',
        expiresAt: '2026-04-16T10:00:00.000Z',
        user: USER_A
      };

      const fetchMock = jest.fn(async (url: string) => {
        if (url.endsWith('/api/auth/login')) return createJsonResponse(loginResponse, 200);
        if (url.endsWith('/api/auth/me')) return createJsonResponse(USER_A, 200);
        if (url.endsWith('/api/stores')) return createJsonResponse(payloads.stores, 200);
        if (url.endsWith('/api/products')) return createJsonResponse(payloads.products, 200);
        if (url.endsWith('/api/orders/assigned')) return createJsonResponse(payloads.orders, 200);
        if (url.endsWith('/api/routes/current')) return createJsonResponse(payloads.route, 200);
        throw new Error(`Unexpected URL: ${url}`);
      });

      const harness = await createTestHarness(fetchMock);
      const useCase = new LoginAndBootstrapUseCase({
        authRepository: harness.authRepository,
        sessionVault: harness.sessionVault,
        userPurgeDao: harness.userPurgeDao,
        fullSyncService: harness.fullSyncService,
        db: harness.db
      });

      const result = await useCase.execute({
        email: USER_A.email,
        password: 'password123'
      });

      expect(result).toEqual({
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: loginResponse.expiresAt,
        initialSyncCompleted: true,
        syncedAt: '2026-04-15T10:05:00.000Z',
        storesCount: 1,
        productsCount: 1,
        ordersCount: 1,
        stopsCount: 1
      });

      expect(await harness.sessionVault.getAccessToken()).toBe('jwt-carlos-token');
      expect(await harness.sessionVault.getSessionMeta()).toEqual({
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: loginResponse.expiresAt,
        initialSyncCompleted: true
      });
      expect(harness.connectivityManager.getSnapshot().state).toBe('ONLINE');
      expect(harness.connectivityManager.getSnapshot().lastSyncAt).toBe('2026-04-15T10:05:00.000Z');
      expect(harness.sqlite.getRows('stores')).toHaveLength(1);
    });

    it('purges all local data belonging to a previous different owner_user_id before syncing the new user (RF12)', async () => {
      const payloadsA = createSamplePayloads(USER_A);
      const payloadsB = createSamplePayloads(USER_B);

      const fetchMock = jest.fn(async (url: string) => {
        if (url.endsWith('/api/auth/login')) {
          return createJsonResponse(
            {
              accessToken: 'jwt-elena-token',
              tokenType: 'Bearer',
              expiresAt: '2026-04-16T12:00:00.000Z',
              user: USER_B
            } satisfies LoginResponseDto,
            200
          );
        }
        if (url.endsWith('/api/auth/me')) return createJsonResponse(USER_B, 200);
        if (url.endsWith('/api/stores')) return createJsonResponse(payloadsB.stores, 200);
        if (url.endsWith('/api/products')) return createJsonResponse(payloadsB.products, 200);
        if (url.endsWith('/api/orders/assigned')) return createJsonResponse(payloadsB.orders, 200);
        if (url.endsWith('/api/routes/current')) return createJsonResponse(payloadsB.route, 200);
        throw new Error(`Unexpected URL: ${url}`);
      });

      const harness = await createTestHarness(fetchMock);

      // Seed prior session and SQLite rows for USER_A
      await harness.sessionVault.saveSession('jwt-carlos-old', {
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: '2026-04-16T10:00:00.000Z',
        initialSyncCompleted: true
      });
      await harness.db.runAsync(
        'INSERT INTO local_users_profile (user_id, email, full_name, phone, role, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [USER_A.id, USER_A.email, USER_A.fullName, USER_A.phone, USER_A.role, '2026-04-15T08:00:00.000Z']
      );
      await harness.db.runAsync(
        'INSERT INTO stores (id, owner_user_id, code, name, address, reference, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          payloadsA.stores[0].id,
          USER_A.id,
          payloadsA.stores[0].code,
          payloadsA.stores[0].name,
          payloadsA.stores[0].address,
          payloadsA.stores[0].reference,
          payloadsA.stores[0].contactName,
          payloadsA.stores[0].contactPhone,
          payloadsA.stores[0].zone,
          payloadsA.stores[0].status,
          payloadsA.stores[0].updatedAt
        ]
      );
      await harness.db.runAsync(
        'INSERT INTO sync_metadata (owner_user_id, scope, last_sync_at, last_attempt_at, last_status, last_error_code, last_error_message) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [USER_A.id, 'FULL', '2026-04-15T08:00:00.000Z', '2026-04-15T08:00:00.000Z', 'SUCCESS', null, null]
      );

      const useCase = new LoginAndBootstrapUseCase({
        authRepository: harness.authRepository,
        sessionVault: harness.sessionVault,
        userPurgeDao: harness.userPurgeDao,
        fullSyncService: harness.fullSyncService,
        db: harness.db
      });

      await useCase.execute({ email: USER_B.email, password: 'password123' });

      expect(harness.sqlite.getRows('stores').filter((r) => r.owner_user_id === USER_A.id)).toHaveLength(0);
      expect(
        harness.sqlite.getRows('local_users_profile').filter((r) => r.user_id === USER_A.id)
      ).toHaveLength(0);
      expect(
        harness.sqlite.getRows('sync_metadata').filter((r) => r.owner_user_id === USER_A.id)
      ).toHaveLength(0);
      expect(harness.sqlite.getRows('stores').filter((r) => r.owner_user_id === USER_B.id)).toHaveLength(1);
    });

    it('keeps initialSyncCompleted as false if initial full sync fails', async () => {
      const fetchMock = jest.fn(async (url: string) => {
        if (url.endsWith('/api/auth/login')) {
          return createJsonResponse(
            {
              accessToken: 'jwt-carlos-token',
              tokenType: 'Bearer',
              expiresAt: '2026-04-16T10:00:00.000Z',
              user: USER_A
            } satisfies LoginResponseDto,
            200
          );
        }
        return createJsonResponse({ message: 'Service unavailable' }, 503);
      });

      const harness = await createTestHarness(fetchMock);
      const useCase = new LoginAndBootstrapUseCase({
        authRepository: harness.authRepository,
        sessionVault: harness.sessionVault,
        userPurgeDao: harness.userPurgeDao,
        fullSyncService: harness.fullSyncService,
        db: harness.db
      });

      await expect(
        useCase.execute({ email: USER_A.email, password: 'password123' })
      ).rejects.toThrow();

      const meta = await harness.sessionVault.getSessionMeta();
      expect(meta?.initialSyncCompleted).toBe(false);
      expect(harness.connectivityManager.getSnapshot().state).toBe('BACKEND_UNAVAILABLE');
    });
  });

  describe('BootstrapSessionUseCase (P04 cold offline launch)', () => {
    it('restores authenticated session WITHOUT any network call when token, initialSyncCompleted, and SQLite last_sync_at exist', async () => {
      const fetchMock = jest.fn(async () => {
        throw new Error('Network must not be called during cold offline bootstrap');
      });

      const harness = await createTestHarness(fetchMock);
      await harness.sessionVault.saveSession('jwt-carlos-token', {
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: '2026-04-16T10:00:00.000Z',
        initialSyncCompleted: true
      });
      await harness.db.runAsync(
        'INSERT INTO sync_metadata (owner_user_id, scope, last_sync_at, last_attempt_at, last_status, last_error_code, last_error_message) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [USER_A.id, 'FULL', '2026-04-15T10:05:00.000Z', '2026-04-15T10:05:00.000Z', 'SUCCESS', null, null]
      );

      const useCase = new BootstrapSessionUseCase({
        sessionVault: harness.sessionVault,
        fullSyncService: harness.fullSyncService
      });

      const result = await useCase.execute();

      expect(result).toEqual({
        authenticated: true,
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: '2026-04-16T10:00:00.000Z',
        lastSyncAt: '2026-04-15T10:05:00.000Z'
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('blocks offline launch when initialSyncCompleted is false', async () => {
      const fetchMock = jest.fn();
      const harness = await createTestHarness(fetchMock);

      await harness.sessionVault.saveSession('jwt-carlos-token', {
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: '2026-04-16T10:00:00.000Z',
        initialSyncCompleted: false
      });

      const useCase = new BootstrapSessionUseCase({
        sessionVault: harness.sessionVault,
        fullSyncService: harness.fullSyncService
      });

      const result = await useCase.execute();
      expect(result).toEqual({
        authenticated: false,
        reason: 'INITIAL_SYNC_INCOMPLETE'
      });
    });

    it('blocks offline launch when SQLite sync_metadata.last_sync_at is missing', async () => {
      const fetchMock = jest.fn();
      const harness = await createTestHarness(fetchMock);

      await harness.sessionVault.saveSession('jwt-carlos-token', {
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: '2026-04-16T10:00:00.000Z',
        initialSyncCompleted: true
      });

      const useCase = new BootstrapSessionUseCase({
        sessionVault: harness.sessionVault,
        fullSyncService: harness.fullSyncService
      });

      const result = await useCase.execute();
      expect(result).toEqual({
        authenticated: false,
        reason: 'MISSING_LOCAL_SYNC_METADATA'
      });
    });

    it('blocks launch after 401 session invalidation', async () => {
      const fetchMock = jest.fn();
      const harness = await createTestHarness(fetchMock);

      await harness.sessionVault.saveSession('jwt-carlos-token', {
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: '2026-04-16T10:00:00.000Z',
        initialSyncCompleted: true
      });
      await harness.db.runAsync(
        'INSERT INTO sync_metadata (owner_user_id, scope, last_sync_at, last_attempt_at, last_status, last_error_code, last_error_message) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [USER_A.id, 'FULL', '2026-04-15T10:05:00.000Z', '2026-04-15T10:05:00.000Z', 'SUCCESS', null, null]
      );

      await invalidateSession({
        sessionVault: harness.sessionVault,
        connectivityManager: harness.connectivityManager
      });

      const useCase = new BootstrapSessionUseCase({
        sessionVault: harness.sessionVault,
        fullSyncService: harness.fullSyncService
      });

      const result = await useCase.execute();
      expect(result).toEqual({
        authenticated: false,
        reason: 'NO_SESSION'
      });
    });
  });

  describe('LogoutUseCase (RF12)', () => {
    it('calls POST /api/auth/logout with 2000ms timeout, stops connectivity/sync, purges SQLite atomically, clears SessionVault, and resets state', async () => {
      const fetchMock = jest.fn(async () => createJsonResponse({ message: 'Logged out' }, 200));
      const harness = await createTestHarness(fetchMock);

      const logoutSpy = jest.spyOn(harness.authRepository, 'logout');
      const stopSpy = jest.spyOn(harness.connectivityManager, 'stop');
      const cancelActiveSync = jest.fn();
      const onLoggedOut = jest.fn();

      await harness.sessionVault.saveSession('jwt-carlos-token', {
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: '2026-04-16T10:00:00.000Z',
        initialSyncCompleted: true
      });
      await harness.db.runAsync(
        'INSERT INTO local_users_profile (user_id, email, full_name, phone, role, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [USER_A.id, USER_A.email, USER_A.fullName, USER_A.phone, USER_A.role, '2026-04-15T08:00:00.000Z']
      );
      await harness.db.runAsync(
        'INSERT INTO sync_metadata (owner_user_id, scope, last_sync_at, last_attempt_at, last_status, last_error_code, last_error_message) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [USER_A.id, 'FULL', '2026-04-15T08:00:00.000Z', '2026-04-15T08:00:00.000Z', 'SUCCESS', null, null]
      );

      const useCase = new LogoutUseCase({
        authRepository: harness.authRepository,
        sessionVault: harness.sessionVault,
        userPurgeDao: harness.userPurgeDao,
        connectivityManager: harness.connectivityManager,
        cancelActiveSync,
        onLoggedOut
      });

      await useCase.execute(USER_A.id);

      expect(logoutSpy).toHaveBeenCalledWith(DEFAULT_LOGOUT_TIMEOUT_MS);
      expect(DEFAULT_LOGOUT_TIMEOUT_MS).toBe(2000);
      expect(cancelActiveSync).toHaveBeenCalledTimes(1);
      expect(stopSpy).toHaveBeenCalledTimes(1);
      expect(harness.sqlite.getRows('local_users_profile')).toHaveLength(0);
      expect(harness.sqlite.getRows('sync_metadata')).toHaveLength(0);
      expect(await harness.sessionVault.getAccessToken()).toBeNull();
      expect(await harness.sessionVault.getSessionMeta()).toBeNull();
      expect(onLoggedOut).toHaveBeenCalledTimes(1);
    });

    it('still purges SQLite and clears SessionVault when remote logout fails offline or times out', async () => {
      const fetchMock = jest.fn();
      const harness = await createTestHarness(fetchMock);

      const authRepoDouble = {
        logout: jest
          .fn()
          .mockRejectedValueOnce(new NetworkOfflineError())
          .mockRejectedValueOnce(new TimeoutError(2000))
      };

      await harness.sessionVault.saveSession('jwt-carlos-token', {
        userId: USER_A.id,
        role: USER_A.role,
        expiresAt: '2026-04-16T10:00:00.000Z',
        initialSyncCompleted: true
      });
      await harness.db.runAsync(
        'INSERT INTO local_users_profile (user_id, email, full_name, phone, role, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [USER_A.id, USER_A.email, USER_A.fullName, USER_A.phone, USER_A.role, '2026-04-15T08:00:00.000Z']
      );

      const onLoggedOut = jest.fn();
      const useCase = new LogoutUseCase({
        authRepository: authRepoDouble,
        sessionVault: harness.sessionVault,
        userPurgeDao: harness.userPurgeDao,
        connectivityManager: harness.connectivityManager,
        onLoggedOut
      });

      await expect(useCase.execute(USER_A.id)).resolves.toEqual({ purgedUserId: USER_A.id });
      expect(harness.sqlite.getRows('local_users_profile')).toHaveLength(0);
      expect(await harness.sessionVault.getAccessToken()).toBeNull();
      expect(onLoggedOut).toHaveBeenCalledTimes(1);
    });
  });

  describe('invalidateSession (controlled 401 handler)', () => {
    it('clears SessionVault and notifies listener without crashing even if SecureStore throws', async () => {
      const onSessionInvalidated = jest.fn();
      const stop = jest.fn();
      const brokenVault = {
        clear: jest.fn(async () => {
          throw new Error('SecureStore unavailable');
        })
      };

      await expect(
        invalidateSession({
          sessionVault: brokenVault,
          connectivityManager: { stop },
          onSessionInvalidated,
          reason: 'Token expired (401)'
        })
      ).resolves.toBeUndefined();

      expect(stop).toHaveBeenCalledTimes(1);
      expect(brokenVault.clear).toHaveBeenCalledTimes(1);
      expect(onSessionInvalidated).toHaveBeenCalledWith('Token expired (401)');
    });
  });
});
