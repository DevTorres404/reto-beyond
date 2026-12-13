import type { PendingOperation, PendingOperationQueue } from '../../sync/PendingOperationQueue';

export interface ListPendingOperationsUseCaseOptions {
  pendingOperationQueue: Pick<PendingOperationQueue, 'listAll' | 'enabled'>;
}

/**
 * Lists all queued/synced/conflicted local operations for the active user (16.4).
 * Decouples feature screens from SQLite and sync infrastructure layers.
 */
export class ListPendingOperationsUseCase {
  private readonly pendingOperationQueue: Pick<PendingOperationQueue, 'listAll' | 'enabled'>;

  constructor(options: ListPendingOperationsUseCaseOptions) {
    this.pendingOperationQueue = options.pendingOperationQueue;
  }

  isEnabled(): boolean {
    return this.pendingOperationQueue.enabled;
  }

  execute(ownerUserId: string): Promise<PendingOperation[]> {
    return this.pendingOperationQueue.listAll(ownerUserId);
  }
}
