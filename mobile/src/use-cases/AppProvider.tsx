import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DatabaseClient } from '../database/DatabaseClient';
import { UserPurgeDao } from '../database/UserPurgeDao';
import { AuthRepository } from '../repositories/AuthRepository';
import { DeliveryRepository } from '../repositories/DeliveryRepository';
import { OrderRepository } from '../repositories/OrderRepository';
import { ProductRepository } from '../repositories/ProductRepository';
import { RouteRepository } from '../repositories/RouteRepository';
import { StoreRepository } from '../repositories/StoreRepository';
import type { LoginRequestDto } from '../repositories/types';
import {
  DEFAULT_API_TIMEOUT_MS,
  DEFAULT_HEALTH_TIMEOUT_MS,
  HttpClient,
  UnauthorizedError
} from '../services/http/HttpClient';
import { SanitizedLogger } from '../services/observability/SanitizedLogger';
import { SessionVault, type UserRole } from '../services/security/SessionVault';
import {
  ConnectivityAndSyncManager,
  type ConnectivitySnapshot
} from '../sync/ConnectivityAndSyncManager';
import { FullSyncService, type FullSyncResult } from '../sync/FullSyncService';
import { HealthProbe } from '../sync/HealthProbe';
import { PendingOperationFlushService } from '../sync/PendingOperationFlushService';
import {
  NoopPendingOperationQueue,
  type PendingOperationQueue
} from '../sync/PendingOperationQueue';
import { SqlitePendingOperationQueue } from '../sync/SqlitePendingOperationQueue';
import { BootstrapSessionUseCase } from './auth/BootstrapSessionUseCase';
import {
  LoginAndBootstrapUseCase,
  type LoginAndBootstrapResult
} from './auth/LoginAndBootstrapUseCase';
import { invalidateSession, LogoutUseCase } from './auth/LogoutUseCase';
import { GetOperationalSummaryUseCase } from './dashboard/GetOperationalSummaryUseCase';
import { ConfirmDeliveryUseCase } from './deliveries/ConfirmDeliveryUseCase';
import { GetOrderDetailUseCase } from './orders/GetOrderDetailUseCase';
import { ListAssignedOrdersUseCase } from './orders/ListAssignedOrdersUseCase';
import { SearchProductsUseCase } from './products/SearchProductsUseCase';
import { GetCurrentRouteUseCase } from './routes/GetCurrentRouteUseCase';
import { GetStoreDetailUseCase } from './stores/GetStoreDetailUseCase';
import { SearchStoresUseCase } from './stores/SearchStoresUseCase';
import { ListPendingOperationsUseCase } from './sync/ListPendingOperationsUseCase';
import { ManualSyncUseCase } from './sync/ManualSyncUseCase';

export interface ActiveSession {
  userId: string;
  role: UserRole;
  expiresAt: string;
  lastSyncAt: string | null;
}

export interface AppContainer {
  db: DatabaseClient;
  userPurgeDao: UserPurgeDao;
  sessionVault: SessionVault;
  logger: SanitizedLogger;
  httpClient: HttpClient;
  healthProbe: HealthProbe;
  connectivityManager: ConnectivityAndSyncManager;
  authRepository: AuthRepository;
  storeRepository: StoreRepository;
  productRepository: ProductRepository;
  orderRepository: OrderRepository;
  routeRepository: RouteRepository;
  deliveryRepository: DeliveryRepository;
  pendingOperationQueue: PendingOperationQueue;
  pendingOperationFlushService: PendingOperationFlushService;
  fullSyncService: FullSyncService;
  isOfflineWriteQueueEnabled: boolean;
  loginAndBootstrapUseCase: LoginAndBootstrapUseCase;
  bootstrapSessionUseCase: BootstrapSessionUseCase;
  logoutUseCase: LogoutUseCase;
  getOperationalSummaryUseCase: GetOperationalSummaryUseCase;
  getCurrentRouteUseCase: GetCurrentRouteUseCase;
  searchStoresUseCase: SearchStoresUseCase;
  getStoreDetailUseCase: GetStoreDetailUseCase;
  listAssignedOrdersUseCase: ListAssignedOrdersUseCase;
  getOrderDetailUseCase: GetOrderDetailUseCase;
  confirmDeliveryUseCase: ConfirmDeliveryUseCase;
  searchProductsUseCase: SearchProductsUseCase;
  listPendingOperationsUseCase: ListPendingOperationsUseCase;
  manualSyncUseCase: ManualSyncUseCase;
}

export interface AppContextValue {
  session: ActiveSession | null;
  isBootstrapping: boolean;
  authError: string | null;
  connectivity: ConnectivitySnapshot;
  container: AppContainer | null;
  login: (credentials: LoginRequestDto) => Promise<LoginAndBootstrapResult>;
  logout: () => Promise<void>;
  invalidateSession: (reason?: string) => Promise<void>;
  syncNow: () => Promise<FullSyncResult | null>;
  clearAuthError: () => void;
}

export interface AppProviderProps {
  children: React.ReactNode;
  containerOverride?: AppContainer;
}

const INITIAL_CONNECTIVITY: ConnectivitySnapshot = {
  state: 'OFFLINE',
  hasNetwork: false,
  isBackendAvailable: false,
  lastSyncAt: null,
  lastError: null
};

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Composition root wiring SQLite, SecureStore, HttpClient, ConnectivityAndSyncManager,
 * all local-first repositories, FullSyncService, and Auth use cases.
 * Keeps app/ and src/features/ completely decoupled from infrastructure layers (RNF04).
 */
export function createAppContainer(
  db: DatabaseClient,
  callbacks: {
    getActiveUserId: () => string | null;
    onSessionInvalidated: (reason: string) => void;
    onLoggedOut: () => void;
    onSyncCompleted: (syncedAt: string) => void;
  },
  options?: {
    enableOfflineWriteQueue?: boolean;
  }
): AppContainer {
  const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:3000';
  const isOfflineWriteQueueEnabled =
    options?.enableOfflineWriteQueue ??
    process.env.EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE === 'true';
  const defaultTimeoutMs = parsePositiveInt(
    process.env.EXPO_PUBLIC_HTTP_TIMEOUT_MS,
    DEFAULT_API_TIMEOUT_MS
  );
  const healthTimeoutMs = parsePositiveInt(
    process.env.EXPO_PUBLIC_HEALTH_TIMEOUT_MS,
    DEFAULT_HEALTH_TIMEOUT_MS
  );

  const logger = new SanitizedLogger();
  const sessionVault = new SessionVault();
  const userPurgeDao = new UserPurgeDao(db);

  const httpClient = new HttpClient({
    baseUrl,
    tokenProvider: sessionVault,
    logger,
    defaultTimeoutMs,
    healthTimeoutMs
  });

  const healthProbe = new HealthProbe(httpClient, healthTimeoutMs);

  let fullSyncServiceRef: FullSyncService | null = null;
  let pendingOperationFlushServiceRef: PendingOperationFlushService | null = null;

  const connectivityManager = new ConnectivityAndSyncManager({
    healthProbe,
    logger,
    onReconnectSync: async () => {
      const activeUserId = callbacks.getActiveUserId();
      if (!activeUserId || !fullSyncServiceRef) {
        return;
      }
      try {
        if (pendingOperationFlushServiceRef) {
          await pendingOperationFlushServiceRef.flush(activeUserId);
        }
        const result = await fullSyncServiceRef.runFullSync(activeUserId);
        callbacks.onSyncCompleted(result.syncedAt);
      } catch (error) {
        if (error instanceof UnauthorizedError) {
          await invalidateSession({
            sessionVault,
            connectivityManager,
            onSessionInvalidated: callbacks.onSessionInvalidated
          });
          return;
        }
        throw error;
      }
    }
  });

  const pendingOperationQueue: PendingOperationQueue = isOfflineWriteQueueEnabled
    ? new SqlitePendingOperationQueue({ db })
    : new NoopPendingOperationQueue();

  const pendingOperationFlushService = new PendingOperationFlushService({
    db,
    httpClient,
    queue: pendingOperationQueue,
    connectivityManager
  });
  pendingOperationFlushServiceRef = pendingOperationFlushService;

  const authRepository = new AuthRepository(db, httpClient);
  const storeRepository = new StoreRepository(db);
  const productRepository = new ProductRepository(db);
  const orderRepository = new OrderRepository(db, storeRepository);
  const routeRepository = new RouteRepository(db);
  const deliveryRepository = new DeliveryRepository({
    db,
    httpClient,
    connectivityManager,
    pendingQueue: pendingOperationQueue
  });

  const fullSyncService = new FullSyncService({
    db,
    httpClient,
    connectivityManager
  });
  fullSyncServiceRef = fullSyncService;

  const loginAndBootstrapUseCase = new LoginAndBootstrapUseCase({
    authRepository,
    sessionVault,
    userPurgeDao,
    fullSyncService,
    db
  });

  const bootstrapSessionUseCase = new BootstrapSessionUseCase({
    sessionVault,
    fullSyncService
  });

  const logoutUseCase = new LogoutUseCase({
    authRepository,
    sessionVault,
    userPurgeDao,
    connectivityManager,
    onLoggedOut: callbacks.onLoggedOut
  });

  const getOperationalSummaryUseCase = new GetOperationalSummaryUseCase({
    authRepository,
    orderRepository,
    routeRepository
  });

  const getCurrentRouteUseCase = new GetCurrentRouteUseCase({
    routeRepository
  });

  const searchStoresUseCase = new SearchStoresUseCase({
    storeRepository
  });

  const getStoreDetailUseCase = new GetStoreDetailUseCase({
    storeRepository,
    orderRepository
  });

  const listAssignedOrdersUseCase = new ListAssignedOrdersUseCase({
    orderRepository
  });

  const getOrderDetailUseCase = new GetOrderDetailUseCase({
    orderRepository
  });

  const confirmDeliveryUseCase = new ConfirmDeliveryUseCase({
    deliveryRepository
  });

  const searchProductsUseCase = new SearchProductsUseCase({
    productRepository
  });

  const listPendingOperationsUseCase = new ListPendingOperationsUseCase({
    pendingOperationQueue
  });

  const manualSyncUseCase = new ManualSyncUseCase({
    fullSyncService,
    pendingOperationFlushService,
    onSyncCompleted: callbacks.onSyncCompleted
  });

  return {
    db,
    userPurgeDao,
    sessionVault,
    logger,
    httpClient,
    healthProbe,
    connectivityManager,
    authRepository,
    storeRepository,
    productRepository,
    orderRepository,
    routeRepository,
    deliveryRepository,
    pendingOperationQueue,
    pendingOperationFlushService,
    fullSyncService,
    isOfflineWriteQueueEnabled,
    loginAndBootstrapUseCase,
    bootstrapSessionUseCase,
    logoutUseCase,
    getOperationalSummaryUseCase,
    getCurrentRouteUseCase,
    searchStoresUseCase,
    getStoreDetailUseCase,
    listAssignedOrdersUseCase,
    getOrderDetailUseCase,
    confirmDeliveryUseCase,
    searchProductsUseCase,
    listPendingOperationsUseCase,
    manualSyncUseCase
  };
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children, containerOverride }: AppProviderProps) {
  const [container, setContainer] = useState<AppContainer | null>(containerOverride ?? null);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [connectivity, setConnectivity] = useState<ConnectivitySnapshot>(
    containerOverride ? containerOverride.connectivityManager.getSnapshot() : INITIAL_CONNECTIVITY
  );

  const sessionRef = useRef<ActiveSession | null>(null);
  sessionRef.current = session;

  const handleSessionInvalidated = useCallback((reason: string) => {
    setSession(null);
    setAuthError(reason);
  }, []);

  const handleLoggedOut = useCallback(() => {
    setSession(null);
    setAuthError(null);
  }, []);

  const handleSyncCompleted = useCallback((syncedAt: string) => {
    setSession((prev) => (prev ? { ...prev, lastSyncAt: syncedAt } : prev));
  }, []);

  useEffect(() => {
    let isMounted = true;
    let unsubscribeConnectivity: (() => void) | null = null;
    let activeManager: ConnectivityAndSyncManager | null = null;

    async function bootstrap() {
      try {
        let resolvedContainer = containerOverride ?? null;
        if (!resolvedContainer) {
          const db = await DatabaseClient.open();
          resolvedContainer = createAppContainer(db, {
            getActiveUserId: () => sessionRef.current?.userId ?? null,
            onSessionInvalidated: handleSessionInvalidated,
            onLoggedOut: handleLoggedOut,
            onSyncCompleted: handleSyncCompleted
          });
        }

        if (!isMounted) {
          return;
        }

        activeManager = resolvedContainer.connectivityManager;
        setContainer(resolvedContainer);
        setConnectivity(activeManager.getSnapshot());
        unsubscribeConnectivity = activeManager.subscribe((snapshot) => {
          if (isMounted) {
            setConnectivity(snapshot);
          }
        });

        const bootstrapResult = await resolvedContainer.bootstrapSessionUseCase.execute();
        if (!isMounted) {
          return;
        }

        if (bootstrapResult.authenticated) {
          setSession({
            userId: bootstrapResult.userId,
            role: bootstrapResult.role,
            expiresAt: bootstrapResult.expiresAt,
            lastSyncAt: bootstrapResult.lastSyncAt
          });
          setIsBootstrapping(false);
          void activeManager.start();
        } else {
          setSession(null);
          setIsBootstrapping(false);
        }
      } catch {
        if (isMounted) {
          setSession(null);
          setIsBootstrapping(false);
        }
      }
    }

    void bootstrap();

    return () => {
      isMounted = false;
      unsubscribeConnectivity?.();
      activeManager?.stop();
    };
  }, [containerOverride, handleLoggedOut, handleSessionInvalidated, handleSyncCompleted]);

  const login = useCallback(
    async (credentials: LoginRequestDto): Promise<LoginAndBootstrapResult> => {
      if (!container) {
        throw new Error('Application container is not ready');
      }
      setAuthError(null);
      const result = await container.loginAndBootstrapUseCase.execute(credentials);
      setSession({
        userId: result.userId,
        role: result.role,
        expiresAt: result.expiresAt,
        lastSyncAt: result.syncedAt
      });
      void container.connectivityManager.start();
      return result;
    },
    [container]
  );

  const logout = useCallback(async (): Promise<void> => {
    if (!container) {
      setSession(null);
      return;
    }
    await container.logoutUseCase.execute(sessionRef.current?.userId);
  }, [container]);

  const handleInvalidate = useCallback(
    async (reason?: string): Promise<void> => {
      if (!container) {
        handleSessionInvalidated(reason ?? 'Session expired. Please sign in again.');
        return;
      }
      await invalidateSession({
        sessionVault: container.sessionVault,
        connectivityManager: container.connectivityManager,
        onSessionInvalidated: handleSessionInvalidated,
        reason
      });
    },
    [container, handleSessionInvalidated]
  );

  const syncNow = useCallback(async (): Promise<FullSyncResult | null> => {
    if (!container || !sessionRef.current) {
      return null;
    }
    try {
      const result = await container.manualSyncUseCase.execute(sessionRef.current.userId);
      handleSyncCompleted(result.syncedAt);
      return result;
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        await handleInvalidate();
        return null;
      }
      throw error;
    }
  }, [container, handleInvalidate, handleSyncCompleted]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      session,
      isBootstrapping,
      authError,
      connectivity,
      container,
      login,
      logout,
      invalidateSession: handleInvalidate,
      syncNow,
      clearAuthError
    }),
    [
      session,
      isBootstrapping,
      authError,
      connectivity,
      container,
      login,
      logout,
      handleInvalidate,
      syncNow,
      clearAuthError
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
}

export function useSession() {
  const {
    session,
    isBootstrapping,
    authError,
    login,
    logout,
    invalidateSession: invalidate,
    clearAuthError
  } = useApp();
  return {
    session,
    isBootstrapping,
    authError,
    login,
    logout,
    invalidateSession: invalidate,
    clearAuthError
  };
}

export function useConnectivity() {
  const { connectivity, syncNow } = useApp();
  return { connectivity, syncNow };
}
