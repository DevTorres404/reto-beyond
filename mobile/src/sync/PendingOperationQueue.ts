/**
 * Feature flag for optional Level 3 offline write queue.
 * Defaults to false to enforce strict RF11 / P06 online confirmation.
 */
export const ENABLE_OFFLINE_WRITE_QUEUE =
  process.env.EXPO_PUBLIC_ENABLE_OFFLINE_WRITE_QUEUE === 'true';

export type PendingOperationType = 'CREATE_DELIVERY';
export type PendingOperationStatus =
  | 'PENDIENTE'
  | 'ENVIANDO'
  | 'SINCRONIZADA'
  | 'CONFLICTO'
  | 'ERROR';

export interface PendingOperation {
  /** Maps 1:1 with HTTP CreateDeliveryRequestDto.idempotencyKey (UUID v4). */
  clientOperationId: string;
  ownerUserId: string;
  operationType: PendingOperationType;
  entityId: string;
  payloadJson: string;
  status: PendingOperationStatus;
  retryCount: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export type EnqueuePendingOperationInput = Omit<
  PendingOperation,
  'status' | 'retryCount' | 'lastError' | 'createdAt' | 'updatedAt'
>;

export interface PendingOperationQueue {
  readonly enabled: boolean;
  enqueue(input: EnqueuePendingOperationInput): Promise<PendingOperation>;
  listPending(ownerUserId: string): Promise<PendingOperation[]>;
  listAll(ownerUserId: string): Promise<PendingOperation[]>;
  markSending(clientOperationId: string): Promise<void>;
  markPending(clientOperationId: string, errorMessage?: string | null): Promise<void>;
  markSynced(clientOperationId: string): Promise<void>;
  markConflict(clientOperationId: string, errorMessage: string): Promise<void>;
  markError(clientOperationId: string, errorMessage: string): Promise<void>;
}

/**
 * Default Level 1/2 implementation when ENABLE_OFFLINE_WRITE_QUEUE is false.
 * Prevents silent offline queueing so deliveries require live server confirmation (RF11, P06).
 */
export class NoopPendingOperationQueue implements PendingOperationQueue {
  readonly enabled = false;

  async enqueue(_input: EnqueuePendingOperationInput): Promise<PendingOperation> {
    throw new Error('Offline write queue is disabled (ENABLE_OFFLINE_WRITE_QUEUE=false)');
  }

  async listPending(_ownerUserId: string): Promise<PendingOperation[]> {
    return [];
  }

  async listAll(_ownerUserId: string): Promise<PendingOperation[]> {
    return [];
  }

  async markSending(_clientOperationId: string): Promise<void> {
    // No-op when offline write queue is disabled.
  }

  async markPending(_clientOperationId: string, _errorMessage?: string | null): Promise<void> {
    // No-op when offline write queue is disabled.
  }

  async markSynced(_clientOperationId: string): Promise<void> {
    // No-op when offline write queue is disabled.
  }

  async markConflict(_clientOperationId: string, _errorMessage: string): Promise<void> {
    // No-op when offline write queue is disabled.
  }

  async markError(_clientOperationId: string, _errorMessage: string): Promise<void> {
    // No-op when offline write queue is disabled.
  }
}
