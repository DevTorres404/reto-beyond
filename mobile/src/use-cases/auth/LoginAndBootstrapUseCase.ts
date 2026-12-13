import type { DatabaseClient } from '../../database/DatabaseClient';
import type { UserPurgeDao } from '../../database/UserPurgeDao';
import type { AuthRepository } from '../../repositories/AuthRepository';
import type { LoginRequestDto } from '../../repositories/types';
import {
  BackendUnavailableError,
  NetworkOfflineError,
  TimeoutError,
  UnauthorizedError
} from '../../services/http/HttpClient';

export type LoginErrorKind =
  | 'INVALID_CREDENTIALS'
  | 'OFFLINE'
  | 'BACKEND_UNAVAILABLE'
  | 'UNKNOWN';

export function classifyLoginError(error: unknown): LoginErrorKind {
  if (error instanceof UnauthorizedError) {
    return 'INVALID_CREDENTIALS';
  }
  if (error instanceof NetworkOfflineError) {
    return 'OFFLINE';
  }
  if (error instanceof BackendUnavailableError || error instanceof TimeoutError) {
    return 'BACKEND_UNAVAILABLE';
  }

  if (error && typeof error === 'object') {
    const candidate = error as { code?: unknown; statusCode?: unknown };
    if (candidate.statusCode === 401 || candidate.code === 'AUTH_UNAUTHORIZED') {
      return 'INVALID_CREDENTIALS';
    }
    if (candidate.code === 'NETWORK_OFFLINE') {
      return 'OFFLINE';
    }
    if (
      candidate.code === 'BACKEND_UNAVAILABLE' ||
      candidate.code === 'REQUEST_TIMEOUT' ||
      (typeof candidate.statusCode === 'number' && candidate.statusCode >= 500)
    ) {
      return 'BACKEND_UNAVAILABLE';
    }
  }

  return 'UNKNOWN';
}
import type { SessionVault, UserRole } from '../../services/security/SessionVault';
import type { FullSyncService } from '../../sync/FullSyncService';

export interface LoginAndBootstrapUseCaseOptions {
  authRepository: Pick<AuthRepository, 'login'>;
  sessionVault: Pick<
    SessionVault,
    'getSessionMeta' | 'saveSession' | 'markInitialSyncCompleted' | 'clear'
  >;
  userPurgeDao: Pick<UserPurgeDao, 'purgeUserData'>;
  fullSyncService: Pick<FullSyncService, 'runFullSync'>;
  db: Pick<DatabaseClient, 'getAllAsync'>;
}

export interface LoginAndBootstrapResult {
  userId: string;
  role: UserRole;
  expiresAt: string;
  initialSyncCompleted: true;
  syncedAt: string;
  storesCount: number;
  productsCount: number;
  ordersCount: number;
  stopsCount: number;
}

interface UserProfileIdRow {
  user_id: string;
}

interface SyncMetadataOwnerRow {
  owner_user_id: string;
}

/**
 * Authenticates a driver/admin against the backend, purges any local data
 * belonging to a previous different user (RF12), persists the JWT exclusively
 * in SessionVault (RNF07), executes the atomic initial FullSync, and marks
 * initialSyncCompleted = true to enable cold offline launches (RF06, P04).
 */
export class LoginAndBootstrapUseCase {
  private readonly authRepository: Pick<AuthRepository, 'login'>;
  private readonly sessionVault: Pick<
    SessionVault,
    'getSessionMeta' | 'saveSession' | 'markInitialSyncCompleted' | 'clear'
  >;
  private readonly userPurgeDao: Pick<UserPurgeDao, 'purgeUserData'>;
  private readonly fullSyncService: Pick<FullSyncService, 'runFullSync'>;
  private readonly db: Pick<DatabaseClient, 'getAllAsync'>;

  constructor(options: LoginAndBootstrapUseCaseOptions) {
    this.authRepository = options.authRepository;
    this.sessionVault = options.sessionVault;
    this.userPurgeDao = options.userPurgeDao;
    this.fullSyncService = options.fullSyncService;
    this.db = options.db;
  }

  async execute(credentials: LoginRequestDto): Promise<LoginAndBootstrapResult> {
    const loginResponse = await this.authRepository.login(credentials);
    const targetUserId = loginResponse.user.id;

    await this.purgeStaleUsers(targetUserId);

    await this.sessionVault.saveSession(loginResponse.accessToken, {
      userId: targetUserId,
      role: loginResponse.user.role,
      expiresAt: loginResponse.expiresAt,
      initialSyncCompleted: false
    });

    try {
      const syncResult = await this.fullSyncService.runFullSync(targetUserId);
      await this.sessionVault.markInitialSyncCompleted();

      return {
        userId: targetUserId,
        role: loginResponse.user.role,
        expiresAt: loginResponse.expiresAt,
        initialSyncCompleted: true,
        syncedAt: syncResult.syncedAt,
        storesCount: syncResult.storesCount,
        productsCount: syncResult.productsCount,
        ordersCount: syncResult.ordersCount,
        stopsCount: syncResult.stopsCount
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        await this.sessionVault.clear();
      }
      throw error;
    }
  }

  private async purgeStaleUsers(targetUserId: string): Promise<void> {
    const staleUserIds = new Set<string>();

    const previousMeta = await this.sessionVault.getSessionMeta();
    if (previousMeta && previousMeta.userId !== targetUserId) {
      staleUserIds.add(previousMeta.userId);
    }

    const [profileRows, syncRows] = await Promise.all([
      this.db.getAllAsync<UserProfileIdRow>('SELECT user_id FROM local_users_profile'),
      this.db.getAllAsync<SyncMetadataOwnerRow>('SELECT owner_user_id FROM sync_metadata')
    ]);

    for (const row of profileRows) {
      if (row.user_id && row.user_id !== targetUserId) {
        staleUserIds.add(row.user_id);
      }
    }

    for (const row of syncRows) {
      if (row.owner_user_id && row.owner_user_id !== targetUserId) {
        staleUserIds.add(row.owner_user_id);
      }
    }

    for (const staleUserId of staleUserIds) {
      await this.userPurgeDao.purgeUserData(staleUserId);
    }
  }
}
