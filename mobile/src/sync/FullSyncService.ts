import type { DatabaseClient } from '../database/DatabaseClient';
import { MalformedPayloadError, type HttpClient } from '../services/http/HttpClient';
import type { SyncMetadataRecord, SyncMetadataStatus } from '../repositories/types';
import type { ConnectivityAndSyncManager } from './ConnectivityAndSyncManager';
import {
  validateAuthenticatedUser,
  validateCurrentRoutePayload,
  validateOrdersPayload,
  validateProductsPayload,
  validateStoresPayload
} from './PayloadValidators';

export const FULL_SYNC_SCOPE = 'FULL';

export interface FullSyncServiceOptions {
  db: DatabaseClient;
  httpClient: HttpClient;
  connectivityManager: Pick<ConnectivityAndSyncManager, 'runWithSyncState'>;
  now?: () => string;
}

export interface FullSyncResult {
  syncedAt: string;
  storesCount: number;
  productsCount: number;
  ordersCount: number;
  stopsCount: number;
}

interface SyncMetadataRow {
  owner_user_id: string;
  scope: string;
  last_sync_at: string | null;
  last_attempt_at: string | null;
  last_status: SyncMetadataStatus;
  last_error_code: string | null;
  last_error_message: string | null;
}

const SNAPSHOT_TABLES_CHILD_FIRST: readonly string[] = [
  'deliveries',
  'order_items',
  'route_stops',
  'orders',
  'routes',
  'stores',
  'products'
];

/**
 * Atomic full synchronization service (RF09, RF10, RNF08).
 * Fetches all 5 user-scoped endpoints in parallel, validates every payload in
 * memory BEFORE touching SQLite, and replaces the user's snapshot inside a
 * single BEGIN IMMEDIATE ... COMMIT transaction (or rolls back cleanly).
 */
export class FullSyncService {
  private readonly db: DatabaseClient;
  private readonly httpClient: HttpClient;
  private readonly connectivityManager: Pick<ConnectivityAndSyncManager, 'runWithSyncState'>;
  private readonly now: () => string;

  constructor(options: FullSyncServiceOptions) {
    this.db = options.db;
    this.httpClient = options.httpClient;
    this.connectivityManager = options.connectivityManager;
    this.now = options.now ?? (() => new Date().toISOString());
  }

  async getSyncMetadata(ownerUserId: string): Promise<SyncMetadataRecord | null> {
    const row = await this.db.getFirstAsync<SyncMetadataRow>(
      'SELECT * FROM sync_metadata WHERE owner_user_id = ? AND scope = ?',
      [ownerUserId, FULL_SYNC_SCOPE]
    );

    if (!row) {
      return null;
    }

    return {
      ownerUserId: row.owner_user_id,
      scope: row.scope,
      lastSyncAt: row.last_sync_at,
      lastAttemptAt: row.last_attempt_at,
      lastStatus: row.last_status,
      lastErrorCode: row.last_error_code,
      lastErrorMessage: row.last_error_message
    };
  }

  async runFullSync(ownerUserId: string): Promise<FullSyncResult> {
    return this.connectivityManager.runWithSyncState(async () => {
      const [rawMe, rawStores, rawProducts, rawOrders, rawRoute] = await Promise.all([
        this.httpClient.get<unknown>('/api/auth/me'),
        this.httpClient.get<unknown>('/api/stores'),
        this.httpClient.get<unknown>('/api/products'),
        this.httpClient.get<unknown>('/api/orders/assigned'),
        this.httpClient.get<unknown>('/api/routes/current')
      ]);

      // Validate all payloads in memory BEFORE opening a SQLite transaction (RNF08)
      const profile = validateAuthenticatedUser(rawMe);
      if (profile.id !== ownerUserId) {
        throw new MalformedPayloadError('Authenticated user payload does not match target owner_user_id');
      }
      const stores = validateStoresPayload(rawStores);
      const products = validateProductsPayload(rawProducts);
      const orders = validateOrdersPayload(rawOrders);
      const currentRoute = validateCurrentRoutePayload(rawRoute);

      const syncedAt = this.now();

      await this.db.runInTransaction(async (tx) => {
        for (const table of SNAPSHOT_TABLES_CHILD_FIRST) {
          await tx.runAsync(`DELETE FROM ${table} WHERE owner_user_id = ?`, [ownerUserId]);
        }

        await tx.runAsync(
          'INSERT OR REPLACE INTO local_users_profile (user_id, email, full_name, phone, role, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [profile.id, profile.email, profile.fullName, profile.phone, profile.role, syncedAt]
        );

        for (const store of stores) {
          await tx.runAsync(
            'INSERT INTO stores (id, owner_user_id, code, name, address, reference, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              store.id,
              ownerUserId,
              store.code,
              store.name,
              store.address,
              store.reference,
              store.contactName,
              store.contactPhone,
              store.zone,
              store.status,
              store.updatedAt
            ]
          );
        }

        for (const product of products) {
          await tx.runAsync(
            'INSERT INTO products (id, owner_user_id, sku, name, description, unit, unit_price, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              product.id,
              ownerUserId,
              product.sku,
              product.name,
              product.description,
              product.unit,
              product.unitPrice,
              product.status,
              product.updatedAt
            ]
          );
        }

        for (const order of orders) {
          await tx.runAsync(
            "INSERT INTO orders (id, owner_user_id, order_number, store_id, store_name, scheduled_date, status, total_amount, notes, sync_origin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'SERVER_CONFIRMED', ?)",
            [
              order.id,
              ownerUserId,
              order.orderNumber,
              order.storeId,
              order.store.name,
              order.scheduledDate,
              order.status,
              order.totalAmount,
              order.notes,
              order.updatedAt
            ]
          );

          for (const item of order.items) {
            await tx.runAsync(
              'INSERT INTO order_items (id, owner_user_id, order_id, product_id, product_sku, product_name, product_unit, quantity, unit_price, line_subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [
                item.id,
                ownerUserId,
                item.orderId,
                item.productId,
                item.productSku,
                item.productName,
                item.productUnit,
                item.quantity,
                item.unitPrice,
                item.lineSubtotal
              ]
            );
          }

          for (const delivery of order.deliveries) {
            await tx.runAsync(
              'INSERT INTO deliveries (id, owner_user_id, idempotency_key, order_id, route_stop_id, result, recipient_name, notes, recorded_at, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [
                delivery.id,
                ownerUserId,
                delivery.idempotencyKey,
                delivery.orderId,
                delivery.routeStopId,
                delivery.result,
                delivery.recipientName,
                delivery.notes,
                delivery.recordedAt,
                delivery.confirmedAt
              ]
            );
          }
        }

        if (currentRoute) {
          await tx.runAsync(
            'INSERT INTO routes (id, owner_user_id, code, name, route_date, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              currentRoute.id,
              ownerUserId,
              currentRoute.code,
              currentRoute.name,
              currentRoute.routeDate,
              currentRoute.status,
              currentRoute.updatedAt
            ]
          );

          for (const stop of currentRoute.stops) {
            await tx.runAsync(
              'INSERT INTO route_stops (id, owner_user_id, route_id, store_id, store_name, store_address, order_id, order_number, order_status, stop_order, visit_status, visit_notes, visited_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              [
                stop.id,
                ownerUserId,
                stop.routeId,
                stop.storeId,
                stop.store.name,
                stop.store.address,
                stop.orderId,
                stop.order?.orderNumber ?? null,
                stop.order?.status ?? null,
                stop.stopOrder,
                stop.visitStatus,
                stop.visitNotes,
                stop.visitedAt,
                stop.updatedAt
              ]
            );
          }
        }

        await tx.runAsync(
          'INSERT OR REPLACE INTO sync_metadata (owner_user_id, scope, last_sync_at, last_attempt_at, last_status, last_error_code, last_error_message) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [ownerUserId, FULL_SYNC_SCOPE, syncedAt, syncedAt, 'SUCCESS', null, null]
        );
      });

      return {
        syncedAt,
        storesCount: stores.length,
        productsCount: products.length,
        ordersCount: orders.length,
        stopsCount: currentRoute?.stops.length ?? 0
      };
    });
  }
}
