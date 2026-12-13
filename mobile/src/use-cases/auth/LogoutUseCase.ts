import type { UserPurgeDao } from '../../database/UserPurgeDao';
import type { AuthRepository } from '../../repositories/AuthRepository';
import { DEFAULT_LOGOUT_TIMEOUT_MS } from '../../services/http/HttpClient';
import type { SessionVault } from '../../services/security/SessionVault';
import type { ConnectivityAndSyncManager } from '../../sync/ConnectivityAndSyncManager';

export interface LogoutUseCaseOptions {
  authRepository: Pick<AuthRepository, 'logout'>;
  sessionVault: Pick<SessionVault, 'getSessionMeta' | 'clear'>;
  userPurgeDao: Pick<UserPurgeDao, 'purgeUserData'>;
  connectivityManager: Pick<ConnectivityAndSyncManager, 'stop'>;
  cancelActiveSync?: () => void;
  onLoggedOut?: () => void;
  logoutTimeoutMs?: number;
}

export interface LogoutResult {
  purgedUserId: string | null;
}

export interface InvalidateSessionOptions {
  sessionVault: Pick<SessionVault, 'clear'>;
  connectivityManager?: Pick<ConnectivityAndSyncManager, 'stop'>;
  onSessionInvalidated?: (reason: string) => void;
  reason?: string;
}

const DEFAULT_401_REASON =
  'Session expired or unauthorized (HTTP 401). Please sign in again.';

/**
 * Controlled HTTP 401 session invalidation helper.
 * Stops connectivity/reconnection timers, clears SessionVault safely without
 * crashing, and notifies UI state so the user is redirected to Login.
 */
export async function invalidateSession(options: InvalidateSessionOptions): Promise<void> {
  try {
    options.connectivityManager?.stop();
  } catch {
    // Best-effort cancellation during 401 invalidation.
  }

  try {
    await options.sessionVault.clear();
  } catch {
    // Never crash when clearing SecureStore during controlled 401 recovery.
  }

  options.onSessionInvalidated?.(options.reason ?? DEFAULT_401_REASON);
}

/**
 * Atomic secure logout (RF12):
 * 1. Sends best-effort POST /api/auth/logout with a finite 2000ms timeout (ignores network failure).
 * 2. Cancels any active sync and stops connectivity listeners/timers.
 * 3. Purges all SQLite tables for the outgoing owner_user_id in one atomic transaction.
 * 4. Clears SessionVault (SecureStore).
 * 5. Resets in-memory session state.
 */
export class LogoutUseCase {
  private readonly authRepository: Pick<AuthRepository, 'logout'>;
  private readonly sessionVault: Pick<SessionVault, 'getSessionMeta' | 'clear'>;
  private readonly userPurgeDao: Pick<UserPurgeDao, 'purgeUserData'>;
  private readonly connectivityManager: Pick<ConnectivityAndSyncManager, 'stop'>;
  private readonly cancelActiveSync?: () => void;
  private readonly onLoggedOut?: () => void;
  private readonly logoutTimeoutMs: number;

  constructor(options: LogoutUseCaseOptions) {
    this.authRepository = options.authRepository;
    this.sessionVault = options.sessionVault;
    this.userPurgeDao = options.userPurgeDao;
    this.connectivityManager = options.connectivityManager;
    this.cancelActiveSync = options.cancelActiveSync;
    this.onLoggedOut = options.onLoggedOut;
    this.logoutTimeoutMs = options.logoutTimeoutMs ?? DEFAULT_LOGOUT_TIMEOUT_MS;
  }

  async execute(explicitUserId?: string): Promise<LogoutResult> {
    const userId = explicitUserId ?? (await this.sessionVault.getSessionMeta())?.userId ?? null;

    try {
      await this.authRepository.logout(this.logoutTimeoutMs);
    } catch {
      // Best-effort remote logout: ignore network, timeout, or backend failures (RF12).
    }

    this.cancelActiveSync?.();
    this.connectivityManager.stop();

    if (userId) {
      await this.userPurgeDao.purgeUserData(userId);
    }

    await this.sessionVault.clear();
    this.onLoggedOut?.();

    return { purgedUserId: userId };
  }
}
