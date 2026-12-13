import type { DatabaseClient } from '../database/DatabaseClient';
import type {
  EnqueuePendingOperationInput,
  PendingOperation,
  PendingOperationQueue,
  PendingOperationStatus,
  PendingOperationType
} from './PendingOperationQueue';

interface PendingOperationRow {
  client_operation_id: string;
  owner_user_id: string;
  operation_type: PendingOperationType;
  entity_id: string;
  payload_json: string;
  status: PendingOperationStatus;
  retry_count: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

function mapPendingOperationRow(row: PendingOperationRow): PendingOperation {
  return {
    clientOperationId: row.client_operation_id,
    ownerUserId: row.owner_user_id,
    operationType: row.operation_type,
    entityId: row.entity_id,
    payloadJson: row.payload_json,
    status: row.status,
    retryCount: Number(row.retry_count),
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export interface SqlitePendingOperationQueueOptions {
  db: DatabaseClient;
  now?: () => string;
}

/**
 * Optional Level 3 SQLite-backed offline write queue (16.2).
 * Persists queued delivery operations in pending_operations with status PENDIENTE
 * and updates orders.sync_origin = 'LOCAL_PENDING' without ever marking an order
 * as server-confirmed before receiving HTTP 200/201 from the backend.
 */
export class SqlitePendingOperationQueue implements PendingOperationQueue {
  readonly enabled = true;

  private readonly db: DatabaseClient;
  private readonly now: () => string;

  constructor(options: SqlitePendingOperationQueueOptions) {
    this.db = options.db;
    this.now = options.now ?? (() => new Date().toISOString());
  }

  async enqueue(input: EnqueuePendingOperationInput): Promise<PendingOperation> {
    const timestamp = this.now();

    await this.db.runInTransaction(async (tx) => {
      await tx.runAsync(
        'INSERT INTO pending_operations (client_operation_id, owner_user_id, operation_type, entity_id, payload_json, status, retry_count, last_error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          input.clientOperationId,
          input.ownerUserId,
          input.operationType,
          input.entityId,
          input.payloadJson,
          'PENDIENTE',
          0,
          null,
          timestamp,
          timestamp
        ]
      );

      if (input.operationType === 'CREATE_DELIVERY') {
        await tx.runAsync(
          "UPDATE orders SET sync_origin = 'LOCAL_PENDING', updated_at = ? WHERE owner_user_id = ? AND id = ?",
          [timestamp, input.ownerUserId, input.entityId]
        );
      }
    });

    return {
      clientOperationId: input.clientOperationId,
      ownerUserId: input.ownerUserId,
      operationType: input.operationType,
      entityId: input.entityId,
      payloadJson: input.payloadJson,
      status: 'PENDIENTE',
      retryCount: 0,
      lastError: null,
      createdAt: timestamp,
      updatedAt: timestamp
    };
  }

  async listPending(ownerUserId: string): Promise<PendingOperation[]> {
    const rows = await this.db.getAllAsync<PendingOperationRow>(
      'SELECT * FROM pending_operations WHERE owner_user_id = ? AND (status = ? OR status = ?) ORDER BY created_at ASC',
      [ownerUserId, 'PENDIENTE', 'ERROR']
    );
    return rows.map(mapPendingOperationRow);
  }

  async listAll(ownerUserId: string): Promise<PendingOperation[]> {
    const rows = await this.db.getAllAsync<PendingOperationRow>(
      'SELECT * FROM pending_operations WHERE owner_user_id = ? ORDER BY created_at ASC',
      [ownerUserId]
    );
    return rows.map(mapPendingOperationRow);
  }

  async markSending(clientOperationId: string): Promise<void> {
    const timestamp = this.now();
    await this.db.runAsync(
      "UPDATE pending_operations SET status = 'ENVIANDO', updated_at = ? WHERE client_operation_id = ?",
      [timestamp, clientOperationId]
    );
  }

  async markPending(clientOperationId: string, errorMessage: string | null = null): Promise<void> {
    const timestamp = this.now();
    await this.db.runAsync(
      "UPDATE pending_operations SET status = 'PENDIENTE', last_error = ?, updated_at = ? WHERE client_operation_id = ?",
      [errorMessage, timestamp, clientOperationId]
    );
  }

  async markSynced(clientOperationId: string): Promise<void> {
    const timestamp = this.now();
    await this.db.runAsync(
      "UPDATE pending_operations SET status = 'SINCRONIZADA', last_error = NULL, updated_at = ? WHERE client_operation_id = ?",
      [timestamp, clientOperationId]
    );
  }

  async markConflict(clientOperationId: string, errorMessage: string): Promise<void> {
    const current = await this.db.getFirstAsync<PendingOperationRow>(
      'SELECT * FROM pending_operations WHERE client_operation_id = ?',
      [clientOperationId]
    );
    const nextRetries = (current ? Number(current.retry_count) : 0) + 1;
    const timestamp = this.now();

    await this.db.runAsync(
      "UPDATE pending_operations SET status = 'CONFLICTO', retry_count = ?, last_error = ?, updated_at = ? WHERE client_operation_id = ?",
      [nextRetries, errorMessage, timestamp, clientOperationId]
    );
  }

  async markError(clientOperationId: string, errorMessage: string): Promise<void> {
    const current = await this.db.getFirstAsync<PendingOperationRow>(
      'SELECT * FROM pending_operations WHERE client_operation_id = ?',
      [clientOperationId]
    );
    const nextRetries = (current ? Number(current.retry_count) : 0) + 1;
    const timestamp = this.now();

    await this.db.runAsync(
      "UPDATE pending_operations SET status = 'ERROR', retry_count = ?, last_error = ?, updated_at = ? WHERE client_operation_id = ?",
      [nextRetries, errorMessage, timestamp, clientOperationId]
    );
  }
}
