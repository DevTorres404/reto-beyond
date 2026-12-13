import type { FullSyncResult, FullSyncService } from '../../sync/FullSyncService';

export interface ManualSyncUseCaseOptions {
  fullSyncService: Pick<FullSyncService, 'runFullSync'>;
  onSyncCompleted?: (syncedAt: string) => void;
}

/**
 * Triggers a manual full synchronization cycle against the backend (RF09, RF10).
 */
export class ManualSyncUseCase {
  private readonly fullSyncService: Pick<FullSyncService, 'runFullSync'>;
  private readonly onSyncCompleted?: (syncedAt: string) => void;

  constructor(options: ManualSyncUseCaseOptions) {
    this.fullSyncService = options.fullSyncService;
    this.onSyncCompleted = options.onSyncCompleted;
  }

  async execute(ownerUserId: string): Promise<FullSyncResult> {
    const result = await this.fullSyncService.runFullSync(ownerUserId);
    this.onSyncCompleted?.(result.syncedAt);
    return result;
  }
}
