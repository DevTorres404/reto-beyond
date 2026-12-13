import type { DatabaseClient } from '../database/DatabaseClient';
import { StoreRepository } from './StoreRepository';
import type {
  DeliveryRecord,
  DeliveryResult,
  OperationalSummary,
  OrderDetail,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  SyncOrigin
} from './types';

interface OrderRow {
  id: string;
  owner_user_id: string;
  order_number: string;
  store_id: string;
  store_name: string;
  scheduled_date: string;
  status: OrderStatus;
  total_amount: number;
  notes: string | null;
  sync_origin: SyncOrigin;
  updated_at: string;
}

interface OrderItemRow {
  id: string;
  owner_user_id: string;
  order_id: string;
  product_id: string;
  product_sku: string;
  product_name: string;
  product_unit: string;
  quantity: number;
  unit_price: number;
  line_subtotal: number;
}

interface DeliveryRow {
  id: string;
  owner_user_id: string;
  idempotency_key: string;
  order_id: string;
  route_stop_id: string | null;
  result: DeliveryResult;
  recipient_name: string | null;
  notes: string | null;
  recorded_at: string;
  confirmed_at: string;
}

interface StatusCountRow {
  status: OrderStatus;
  count: number;
}

function mapOrderRow(row: OrderRow): OrderRecord {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    orderNumber: row.order_number,
    storeId: row.store_id,
    storeName: row.store_name,
    scheduledDate: row.scheduled_date,
    status: row.status,
    totalAmount: Number(row.total_amount),
    notes: row.notes,
    syncOrigin: row.sync_origin,
    updatedAt: row.updated_at
  };
}

function mapOrderItemRow(row: OrderItemRow): OrderItemRecord {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    orderId: row.order_id,
    productId: row.product_id,
    productSku: row.product_sku,
    productName: row.product_name,
    productUnit: row.product_unit,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    lineSubtotal: Number(row.line_subtotal)
  };
}

function mapDeliveryRow(row: DeliveryRow): DeliveryRecord {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    idempotencyKey: row.idempotency_key,
    orderId: row.order_id,
    routeStopId: row.route_stop_id,
    result: row.result,
    recipientName: row.recipient_name,
    notes: row.notes,
    recordedAt: row.recorded_at,
    confirmedAt: row.confirmed_at
  };
}

export class OrderRepository {
  private readonly db: DatabaseClient;
  private readonly storeRepository: StoreRepository;

  constructor(db: DatabaseClient, storeRepository?: StoreRepository) {
    this.db = db;
    this.storeRepository = storeRepository ?? new StoreRepository(db);
  }

  async listAssigned(
    ownerUserId: string,
    status?: OrderStatus | 'TODOS'
  ): Promise<OrderRecord[]> {
    if (status && status !== 'TODOS') {
      const rows = await this.db.getAllAsync<OrderRow>(
        'SELECT * FROM orders WHERE owner_user_id = ? AND status = ? ORDER BY scheduled_date ASC, order_number ASC',
        [ownerUserId, status]
      );
      return rows.map(mapOrderRow);
    }

    const rows = await this.db.getAllAsync<OrderRow>(
      'SELECT * FROM orders WHERE owner_user_id = ? ORDER BY scheduled_date ASC, order_number ASC',
      [ownerUserId]
    );
    return rows.map(mapOrderRow);
  }

  async listByStore(ownerUserId: string, storeId: string): Promise<OrderRecord[]> {
    const rows = await this.db.getAllAsync<OrderRow>(
      'SELECT * FROM orders WHERE owner_user_id = ? AND store_id = ? ORDER BY scheduled_date ASC, order_number ASC',
      [ownerUserId, storeId]
    );
    return rows.map(mapOrderRow);
  }

  async getOperationalSummary(ownerUserId: string): Promise<OperationalSummary> {
    const rows = await this.db.getAllAsync<StatusCountRow>(
      'SELECT status, COUNT(*) AS count FROM orders WHERE owner_user_id = ? GROUP BY status',
      [ownerUserId]
    );

    const summary: OperationalSummary = {
      totalOrders: 0,
      pendingCount: 0,
      deliveredCount: 0,
      notDeliveredCount: 0,
      incidentCount: 0
    };

    for (const row of rows) {
      const count = Number(row.count);
      summary.totalOrders += count;
      switch (row.status) {
        case 'PENDIENTE':
          summary.pendingCount = count;
          break;
        case 'ENTREGADO':
          summary.deliveredCount = count;
          break;
        case 'NO_ENTREGADO':
          summary.notDeliveredCount = count;
          break;
        case 'INCIDENCIA':
          summary.incidentCount = count;
          break;
      }
    }

    return summary;
  }

  async getById(ownerUserId: string, orderId: string): Promise<OrderDetail | null> {
    const orderRow = await this.db.getFirstAsync<OrderRow>(
      'SELECT * FROM orders WHERE owner_user_id = ? AND id = ?',
      [ownerUserId, orderId]
    );

    if (!orderRow) {
      return null;
    }

    const order = mapOrderRow(orderRow);
    const [store, itemRows, deliveryRows] = await Promise.all([
      this.storeRepository.getById(ownerUserId, order.storeId),
      this.db.getAllAsync<OrderItemRow>(
        'SELECT * FROM order_items WHERE owner_user_id = ? AND order_id = ? ORDER BY product_name ASC',
        [ownerUserId, orderId]
      ),
      this.db.getAllAsync<DeliveryRow>(
        'SELECT * FROM deliveries WHERE owner_user_id = ? AND order_id = ? ORDER BY confirmed_at DESC',
        [ownerUserId, orderId]
      )
    ]);

    return {
      ...order,
      store,
      items: itemRows.map(mapOrderItemRow),
      deliveries: deliveryRows.map(mapDeliveryRow)
    };
  }
}
