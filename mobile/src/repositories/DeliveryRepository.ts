import type { DatabaseClient } from '../database/DatabaseClient';
import {
  BackendUnavailableError,
  NetworkOfflineError,
  TimeoutError,
  type HttpClient
} from '../services/http/HttpClient';
import type { ConnectivityAndSyncManager } from '../sync/ConnectivityAndSyncManager';
import { validateDeliveryConfirmedResponse } from '../sync/PayloadValidators';
import {
  NoopPendingOperationQueue,
  type PendingOperation,
  type PendingOperationQueue
} from '../sync/PendingOperationQueue';
import { SqlitePendingOperationQueue } from '../sync/SqlitePendingOperationQueue';
import type {
  CreateDeliveryInput,
  CreateDeliveryRequestDto,
  DeliveryConfirmedResponseDto
} from './types';

export type DeliverySubmissionResult =
  | { mode: 'SERVER_CONFIRMED'; confirmed: DeliveryConfirmedResponseDto }
  | { mode: 'QUEUED_OFFLINE'; operation: PendingOperation };

export function generateUuidV4(): string {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string; getRandomValues?: (arr: Uint8Array) => Uint8Array } }).crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  // RFC 4122 version 4 and variant bits
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10, 16).join('')
  ].join('-');
}

export interface DeliveryRepositoryOptions {
  db: DatabaseClient;
  httpClient: HttpClient;
  connectivityManager: Pick<ConnectivityAndSyncManager, 'getState' | 'markBackendUnavailable'>;
  pendingQueue?: PendingOperationQueue;
  enableOfflineWriteQueue?: boolean;
  uuidGenerator?: () => string;
  now?: () => string;
}

/**
 * Confirms deliveries strictly against the authoritative backend (RF11, P06),
 * or enqueues them locally as PENDIENTE (never server-confirmed) when optional
 * Level 3 offline write queue is explicitly enabled (16.2).
 * Generates a UUID v4 idempotencyKey mapped 1:1 to SQLite deliveries.idempotency_key
 * and pending_operations.client_operation_id.
 */
export class DeliveryRepository {
  private readonly db: DatabaseClient;
  private readonly httpClient: HttpClient;
  private readonly connectivityManager: Pick<
    ConnectivityAndSyncManager,
    'getState' | 'markBackendUnavailable'
  >;
  private readonly pendingQueue: PendingOperationQueue;
  private readonly uuidGenerator: () => string;
  private readonly now: () => string;

  constructor(options: DeliveryRepositoryOptions) {
    this.db = options.db;
    this.httpClient = options.httpClient;
    this.connectivityManager = options.connectivityManager;
    this.now = options.now ?? (() => new Date().toISOString());
    this.pendingQueue =
      options.pendingQueue ??
      (options.enableOfflineWriteQueue
        ? new SqlitePendingOperationQueue({ db: options.db, now: this.now })
        : new NoopPendingOperationQueue());
    this.uuidGenerator = options.uuidGenerator ?? generateUuidV4;
  }

  isOfflineQueueEnabled(): boolean {
    return this.pendingQueue.enabled;
  }

  private buildRequestDto(input: CreateDeliveryInput): CreateDeliveryRequestDto {
    const idempotencyKey = input.idempotencyKey ?? this.uuidGenerator();
    const requestDto: CreateDeliveryRequestDto = {
      idempotencyKey,
      orderId: input.orderId,
      result: input.result,
      recordedAt: input.recordedAt ?? this.now()
    };

    if (input.routeStopId) {
      requestDto.routeStopId = input.routeStopId;
    }
    if (input.recipientName) {
      requestDto.recipientName = input.recipientName;
    }
    if (input.notes) {
      requestDto.notes = input.notes;
    }

    return requestDto;
  }

  async submitDelivery(
    ownerUserId: string,
    input: CreateDeliveryInput
  ): Promise<DeliverySubmissionResult> {
    const requestDto = this.buildRequestDto(input);
    const currentState = this.connectivityManager.getState();

    if (currentState === 'OFFLINE' || currentState === 'BACKEND_UNAVAILABLE') {
      if (this.pendingQueue.enabled) {
        const operation = await this.pendingQueue.enqueue({
          clientOperationId: requestDto.idempotencyKey,
          ownerUserId,
          operationType: 'CREATE_DELIVERY',
          entityId: requestDto.orderId,
          payloadJson: JSON.stringify(requestDto)
        });
        return { mode: 'QUEUED_OFFLINE', operation };
      }

      if (currentState === 'OFFLINE') {
        throw new NetworkOfflineError(
          'Delivery confirmation requires an active internet connection and server confirmation'
        );
      }
      throw new BackendUnavailableError(
        'Backend server is unavailable; delivery cannot be confirmed right now'
      );
    }

    try {
      const confirmed = await this.confirmDelivery(ownerUserId, {
        ...input,
        idempotencyKey: requestDto.idempotencyKey,
        recordedAt: requestDto.recordedAt
      });
      return { mode: 'SERVER_CONFIRMED', confirmed };
    } catch (error) {
      const isTransportFailure =
        error instanceof NetworkOfflineError ||
        error instanceof BackendUnavailableError ||
        error instanceof TimeoutError;

      if (isTransportFailure && this.pendingQueue.enabled) {
        const operation = await this.pendingQueue.enqueue({
          clientOperationId: requestDto.idempotencyKey,
          ownerUserId,
          operationType: 'CREATE_DELIVERY',
          entityId: requestDto.orderId,
          payloadJson: JSON.stringify(requestDto)
        });
        return { mode: 'QUEUED_OFFLINE', operation };
      }

      throw error;
    }
  }

  async confirmDelivery(
    ownerUserId: string,
    input: CreateDeliveryInput
  ): Promise<DeliveryConfirmedResponseDto> {
    const currentState = this.connectivityManager.getState();
    if (currentState === 'OFFLINE') {
      throw new NetworkOfflineError(
        'Delivery confirmation requires an active internet connection and server confirmation'
      );
    }
    if (currentState === 'BACKEND_UNAVAILABLE') {
      throw new BackendUnavailableError(
        'Backend server is unavailable; delivery cannot be confirmed right now'
      );
    }

    const idempotencyKey = input.idempotencyKey ?? this.uuidGenerator();
    const requestDto: CreateDeliveryRequestDto = {
      idempotencyKey,
      orderId: input.orderId,
      result: input.result,
      recordedAt: input.recordedAt ?? this.now()
    };

    if (input.routeStopId) {
      requestDto.routeStopId = input.routeStopId;
    }
    if (input.recipientName) {
      requestDto.recipientName = input.recipientName;
    }
    if (input.notes) {
      requestDto.notes = input.notes;
    }

    let rawResponse: unknown;
    try {
      rawResponse = await this.httpClient.post<unknown>('/api/deliveries', requestDto);
    } catch (error) {
      if (error instanceof BackendUnavailableError || error instanceof TimeoutError) {
        this.connectivityManager.markBackendUnavailable(error.message);
      }
      throw error;
    }

    const confirmed = validateDeliveryConfirmedResponse(rawResponse);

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
    });

    return confirmed;
  }
}
