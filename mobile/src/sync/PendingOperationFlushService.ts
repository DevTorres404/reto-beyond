import type { DatabaseClient } from '../database/DatabaseClient';
import type { CreateDeliveryRequestDto } from '../repositories/types';
import {
  BackendUnavailableError,
  ConflictError,
  NetworkOfflineError,
  TimeoutError,
  type HttpClient
} from '../services/http/HttpClient';
import type { ConnectivityAndSyncManager } from './ConnectivityAndSyncManager';
import { validateDeliveryConfirmedResponse } from './PayloadValidators';
import type { PendingOperation, PendingOperationQueue } from './PendingOperationQueue';

export interface PendingOperationFlushServiceOptions {
  db: DatabaseClient;
  httpClient: HttpClient;
  queue: PendingOperationQueue;
  connectivityManager?: Pick<ConnectivityAndSyncManager, 'markBackendUnavailable'>;
  now?: () => string;
}

export interface PendingFlushResult {
  processedCount: number;
  syncedCount: number;
  conflictCount: number;
  errorCount: number;
  skippedOffline: boolean;
}

function parseDeliveryPayload(op: PendingOperation): CreateDeliveryRequestDto {
  const parsed = JSON.parse(op.payloadJson) as Partial<CreateDeliveryRequestDto>;
  if (!parsed || typeof parsed !== 'object' || !parsed.orderId || !parsed.result || !parsed.recordedAt) {
    throw new Error(`Invalid queued delivery payload for operation ${op.clientOperationId}`);
  }
  return {
    ...parsed,
    idempotencyKey: op.clientOperationId,
    orderId: parsed.orderId,
    result: parsed.result,
    recordedAt: parsed.recordedAt
  };
}

/**
 * Optional Level 3 FIFO flush service (16.3).
 * Drains pending_operations in created_at ASC order via POST /api/deliveries
 * with idempotencyKey === client_operation_id. Marks SINCRONIZADA and updates
 * local SQLite tables on HTTP 200/201, or marks CONFLICTO with visible last_error
 * on HTTP 409 without silently overwriting local state.
 */
export class PendingOperationFlushService {
  private readonly db: DatabaseClient;
  private readonly httpClient: HttpClient;
  private readonly queue: PendingOperationQueue;
  private readonly connectivityManager?: Pick<ConnectivityAndSyncManager, 'markBackendUnavailable'>;
  private readonly now: () => string;

  constructor(options: PendingOperationFlushServiceOptions) {
    this.db = options.db;
    this.httpClient = options.httpClient;
    this.queue = options.queue;
    this.connectivityManager = options.connectivityManager;
    this.now = options.now ?? (() => new Date().toISOString());
  }

  async flush(ownerUserId: string): Promise<PendingFlushResult> {
    if (!this.queue.enabled) {
      return {
        processedCount: 0,
        syncedCount: 0,
        conflictCount: 0,
        errorCount: 0,
        skippedOffline: false
      };
    }

    const pendingOps = await this.queue.listPending(ownerUserId);
    let processedCount = 0;
    let syncedCount = 0;
    let conflictCount = 0;
    let errorCount = 0;
    let skippedOffline = false;

    for (const op of pendingOps) {
      let requestDto: CreateDeliveryRequestDto;
      try {
        requestDto = parseDeliveryPayload(op);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Invalid pending payload';
        await this.queue.markError(op.clientOperationId, message);
        processedCount += 1;
        errorCount += 1;
        continue;
      }

      await this.queue.markSending(op.clientOperationId);

      try {
        const rawResponse = await this.httpClient.post<unknown>('/api/deliveries', requestDto);
        const confirmed = validateDeliveryConfirmedResponse(rawResponse);
        const timestamp = this.now();

        await this.db.runInTransaction(async (tx) => {
          await tx.runAsync(
            'INSERT OR REPLACE INTO deliveries (id, owner_user_id, idempotency_key, order_id, route_stop_id, result, recipient_name, notes, recorded_at, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              confirmed.delivery.id,
              ownerUserId,
              confirmed.delivery.idempotencyKey,
              confirmed.delivery.orderId,
              confirmed.delivery.routeStopId,
              confirmed.delivery.result,
              confirmed.delivery.recipientName,
              confirmed.delivery.notes,
              confirmed.delivery.recordedAt,
              confirmed.delivery.confirmedAt
            ]
          );

          await tx.runAsync(
            "UPDATE orders SET status = ?, sync_origin = 'SERVER_CONFIRMED', updated_at = ? WHERE owner_user_id = ? AND id = ?",
            [
              confirmed.updatedOrder.status,
              confirmed.updatedOrder.updatedAt,
              ownerUserId,
              confirmed.updatedOrder.id
            ]
          );

          if (confirmed.updatedRouteStop) {
            await tx.runAsync(
              'UPDATE route_stops SET visit_status = ?, visited_at = ?, order_status = ?, updated_at = ? WHERE owner_user_id = ? AND id = ?',
              [
                confirmed.updatedRouteStop.visitStatus,
                confirmed.updatedRouteStop.visitedAt,
                confirmed.updatedOrder.status,
                confirmed.updatedOrder.updatedAt,
                ownerUserId,
                confirmed.updatedRouteStop.id
              ]
            );
          }

          await tx.runAsync(
            "UPDATE pending_operations SET status = 'SINCRONIZADA', last_error = NULL, updated_at = ? WHERE client_operation_id = ?",
            [timestamp, op.clientOperationId]
          );
        });

        processedCount += 1;
        syncedCount += 1;
      } catch (error) {
        if (error instanceof ConflictError) {
          await this.queue.markConflict(op.clientOperationId, error.message);
          processedCount += 1;
          conflictCount += 1;
          continue;
        }

        if (
          error instanceof NetworkOfflineError ||
          error instanceof BackendUnavailableError ||
          error instanceof TimeoutError
        ) {
          await this.queue.markPending(op.clientOperationId, error.message);
          if (error instanceof BackendUnavailableError || error instanceof TimeoutError) {
            this.connectivityManager?.markBackendUnavailable(error.message);
          }
          skippedOffline = true;
          break;
        }

        const message = error instanceof Error ? error.message : 'Unexpected flush error';
        await this.queue.markError(op.clientOperationId, message);
        processedCount += 1;
        errorCount += 1;
      }
    }

    return {
      processedCount,
      syncedCount,
      conflictCount,
      errorCount,
      skippedOffline
    };
  }
}
