import type { FullSyncResult, FullSyncService } from '../../sync/FullSyncService';
import type { PendingOperationFlushService } from '../../sync/PendingOperationFlushService';

export interface ManualSyncUseCaseOptions {
  fullSyncService: Pick<FullSyncService, 'runFullSync'>;
  pendingOperationFlushService?: Pick<PendingOperationFlushService, 'flush'>;
  onSyncCompleted?: (syncedAt: string) => void;
}

/**
 * Triggers a manual full synchronization cycle against the backend (RF09, RF10).
 * When Level 3 offline write queue is enabled, drains pending operations in FIFO order
 * before pulling the authoritative snapshot (16.3).
 */
export class ManualSyncUseCase {
  private readonly fullSyncService: Pick<FullSyncService, 'runFullSync'>;
  private readonly pendingOperationFlushService?: Pick<PendingOperationFlushService, 'flush'>;
  private readonly onSyncCompleted?: (syncedAt: string) => void;

  constructor(options: ManualSyncUseCaseOptions) {
    this.fullSyncService = options.fullSyncService;
    this.pendingOperationFlushService = options.pendingOperationFlushService;
    this.onSyncCompleted = options.onSyncCompleted;
  }

  async execute(ownerUserId: string): Promise<FullSyncResult> {
    if (this.pendingOperationFlushService) {
      await this.pendingOperationFlushService.flush(ownerUserId);
    }
    const result = await this.fullSyncService.runFullSync(ownerUserId);
    this.onSyncCompleted?.(result.syncedAt);
    return result;
  }
}
