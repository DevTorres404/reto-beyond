import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import {
  BackendUnavailableError,
  NetworkOfflineError,
  TimeoutError
} from '../services/http/HttpErrors';
import { SanitizedLogger } from '../services/observability/SanitizedLogger';
import { HealthProbe } from './HealthProbe';

export type ConnectivityState =
  | 'ONLINE'
  | 'OFFLINE'
  | 'BACKEND_UNAVAILABLE'
  | 'SYNCING'
  | 'SYNC_ERROR';

export interface ConnectivitySnapshot {
  readonly state: ConnectivityState;
  readonly hasNetwork: boolean;
  readonly isBackendAvailable: boolean;
  readonly lastSyncAt: string | null;
  readonly lastError: string | null;
}

export interface NetInfoAdapter {
  fetch: () => Promise<NetInfoState>;
  addEventListener: (listener: (state: NetInfoState) => void) => () => void;
}

export interface ConnectivityManagerOptions {
  healthProbe: Pick<HealthProbe, 'check'>;
  netInfo?: NetInfoAdapter;
  onReconnectSync?: () => Promise<void>;
  reconnectDebounceMs?: number;
  logger?: SanitizedLogger;
  now?: () => string;
}

export type ConnectivityListener = (snapshot: ConnectivitySnapshot) => void;

const DEFAULT_RECONNECT_DEBOUNCE_MS = 500;

function isNetworkActive(netState: NetInfoState): boolean {
  return netState.isConnected === true && netState.isInternetReachable !== false;
}

/**
 * 5-state connectivity and sync state machine combining OS network detection
 * (NetInfo) with backend health probing (GET /api/health) to distinguish
 * OFFLINE (P03) from BACKEND_UNAVAILABLE (P09) and automate debounced
 * reconnection syncs (P07, P10).
 */
export class ConnectivityAndSyncManager {
  private readonly healthProbe: Pick<HealthProbe, 'check'>;
  private readonly netInfo: NetInfoAdapter;
  private readonly onReconnectSync?: () => Promise<void>;
  private readonly reconnectDebounceMs: number;
  private readonly logger: SanitizedLogger;
  private readonly now: () => string;

  private readonly listeners = new Set<ConnectivityListener>();
  private unsubscribeNetInfo: (() => void) | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private snapshot: ConnectivitySnapshot = {
    state: 'OFFLINE',
    hasNetwork: false,
    isBackendAvailable: false,
    lastSyncAt: null,
    lastError: null
  };

  constructor(options: ConnectivityManagerOptions) {
    this.healthProbe = options.healthProbe;
    this.netInfo = options.netInfo ?? NetInfo;
    this.onReconnectSync = options.onReconnectSync;
    this.reconnectDebounceMs = options.reconnectDebounceMs ?? DEFAULT_RECONNECT_DEBOUNCE_MS;
    this.logger = options.logger ?? new SanitizedLogger();
    this.now = options.now ?? (() => new Date().toISOString());
  }

  getSnapshot(): ConnectivitySnapshot {
    return this.snapshot;
  }

  getState(): ConnectivityState {
    return this.snapshot.state;
  }

  subscribe(listener: ConnectivityListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async start(): Promise<ConnectivitySnapshot> {
    if (!this.unsubscribeNetInfo) {
      this.unsubscribeNetInfo = this.netInfo.addEventListener((netState) => {
        this.handleNetInfoChange(netState);
      });
    }
    return this.probeAndTransition();
  }

  stop(): void {
    if (this.unsubscribeNetInfo) {
      this.unsubscribeNetInfo();
      this.unsubscribeNetInfo = null;
    }
    this.clearReconnectTimer();
  }

  markBackendUnavailable(reason = 'Backend service is unavailable'): void {
    this.updateSnapshot({
      state: 'BACKEND_UNAVAILABLE',
      isBackendAvailable: false,
      lastError: reason
    });
  }

  async probeAndTransition(netStateOverride?: NetInfoState): Promise<ConnectivitySnapshot> {
    const netState = netStateOverride ?? (await this.netInfo.fetch());
    const hasNetwork = isNetworkActive(netState);

    if (!hasNetwork) {
      this.updateSnapshot({
        state: 'OFFLINE',
        hasNetwork: false,
        isBackendAvailable: false
      });
      return this.snapshot;
    }

    const previousState = this.snapshot.state;
    const probeResult = await this.healthProbe.check();

    if (!probeResult.available) {
      this.updateSnapshot({
        state: 'BACKEND_UNAVAILABLE',
        hasNetwork: true,
        isBackendAvailable: false,
        lastError: probeResult.error?.message ?? 'Backend service is unavailable'
      });
      return this.snapshot;
    }

    const recoveringFromDisconnect =
      previousState === 'OFFLINE' || previousState === 'BACKEND_UNAVAILABLE';

    if (recoveringFromDisconnect && this.onReconnectSync) {
      try {
        await this.runWithSyncState(this.onReconnectSync);
      } catch (error) {
        this.logger.warn('Reconnect sync failed', { error });
      }
      return this.snapshot;
    }

    this.updateSnapshot({
      state: 'ONLINE',
      hasNetwork: true,
      isBackendAvailable: true,
      lastError: null
    });
    return this.snapshot;
  }

  async runWithSyncState<T>(fn: () => Promise<T>): Promise<T> {
    this.updateSnapshot({
      state: 'SYNCING',
      lastError: null
    });

    try {
      const result = await fn();
      this.updateSnapshot({
        state: 'ONLINE',
        hasNetwork: true,
        isBackendAvailable: true,
        lastSyncAt: this.now(),
        lastError: null
      });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (error instanceof NetworkOfflineError) {
        this.updateSnapshot({
          state: 'OFFLINE',
          hasNetwork: false,
          isBackendAvailable: false,
          lastError: message
        });
      } else if (error instanceof BackendUnavailableError || error instanceof TimeoutError) {
        this.updateSnapshot({
          state: 'BACKEND_UNAVAILABLE',
          isBackendAvailable: false,
          lastError: message
        });
      } else {
        this.updateSnapshot({
          state: 'SYNC_ERROR',
          lastError: message
        });
      }

      throw error;
    }
  }

  private handleNetInfoChange(netState: NetInfoState): void {
    const hasNetwork = isNetworkActive(netState);
    this.clearReconnectTimer();

    if (!hasNetwork) {
      this.updateSnapshot({
        state: 'OFFLINE',
        hasNetwork: false,
        isBackendAvailable: false
      });
      return;
    }

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.probeAndTransition(netState);
    }, this.reconnectDebounceMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private updateSnapshot(patch: Partial<ConnectivitySnapshot>): void {
    const next: ConnectivitySnapshot = {
      ...this.snapshot,
      ...patch
    };

    const changed =
      next.state !== this.snapshot.state ||
      next.hasNetwork !== this.snapshot.hasNetwork ||
      next.isBackendAvailable !== this.snapshot.isBackendAvailable ||
      next.lastSyncAt !== this.snapshot.lastSyncAt ||
      next.lastError !== this.snapshot.lastError;

    if (!changed) {
      return;
    }

    this.snapshot = next;
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }
}
