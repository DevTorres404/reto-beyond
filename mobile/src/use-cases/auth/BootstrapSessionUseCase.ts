import type { SessionVault, UserRole } from '../../services/security/SessionVault';
import type { FullSyncService } from '../../sync/FullSyncService';

export interface BootstrapSessionUseCaseOptions {
  sessionVault: Pick<SessionVault, 'getAccessToken' | 'getSessionMeta'>;
  fullSyncService: Pick<FullSyncService, 'getSyncMetadata'>;
}

export type BootstrapFailureReason =
  | 'NO_SESSION'
  | 'INITIAL_SYNC_INCOMPLETE'
  | 'MISSING_LOCAL_SYNC_METADATA';

export type BootstrapSessionResult =
  | {
      authenticated: true;
      userId: string;
      role: UserRole;
      expiresAt: string;
      lastSyncAt: string;
    }
  | {
      authenticated: false;
      reason: BootstrapFailureReason;
    };

/**
 * Restores an authenticated session on cold app launch WITHOUT any network
 * dependency (RF06, P04). Requires a valid token in SessionVault,
 * initialSyncCompleted === true, and a matching sync_metadata.last_sync_at
 * entry in SQLite for that owner_user_id.
 */
export class BootstrapSessionUseCase {
  private readonly sessionVault: Pick<SessionVault, 'getAccessToken' | 'getSessionMeta'>;
  private readonly fullSyncService: Pick<FullSyncService, 'getSyncMetadata'>;

  constructor(options: BootstrapSessionUseCaseOptions) {
    this.sessionVault = options.sessionVault;
    this.fullSyncService = options.fullSyncService;
  }

  async execute(): Promise<BootstrapSessionResult> {
    const [token, meta] = await Promise.all([
      this.sessionVault.getAccessToken(),
      this.sessionVault.getSessionMeta()
    ]);

    if (!token || !meta) {
      return {
        authenticated: false,
        reason: 'NO_SESSION'
      };
    }

    if (!meta.initialSyncCompleted) {
      return {
        authenticated: false,
        reason: 'INITIAL_SYNC_INCOMPLETE'
      };
    }

    const syncMetadata = await this.fullSyncService.getSyncMetadata(meta.userId);
    if (!syncMetadata || !syncMetadata.lastSyncAt) {
      return {
        authenticated: false,
        reason: 'MISSING_LOCAL_SYNC_METADATA'
      };
    }

    return {
      authenticated: true,
      userId: meta.userId,
      role: meta.role,
      expiresAt: meta.expiresAt,
      lastSyncAt: syncMetadata.lastSyncAt
    };
  }
}
