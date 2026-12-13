import type { DatabaseClient } from '../database/DatabaseClient';
import type { OrderStatus, RouteStatus, RouteStopRecord, RouteWithStops, VisitStatus } from './types';

interface RouteRow {
  id: string;
  owner_user_id: string;
  code: string;
  name: string;
  route_date: string;
  status: RouteStatus;
  updated_at: string;
}

interface RouteStopRow {
  id: string;
  owner_user_id: string;
  route_id: string;
  store_id: string;
  store_name: string;
  store_address: string;
  order_id: string | null;
  order_number: string | null;
  order_status: OrderStatus | null;
  stop_order: number;
  visit_status: VisitStatus;
  visit_notes: string | null;
  visited_at: string | null;
  updated_at: string;
}

function mapRouteStopRow(row: RouteStopRow): RouteStopRecord {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    routeId: row.route_id,
    storeId: row.store_id,
    storeName: row.store_name,
    storeAddress: row.store_address,
    orderId: row.order_id,
    orderNumber: row.order_number,
    orderStatus: row.order_status,
    stopOrder: Number(row.stop_order),
    visitStatus: row.visit_status,
    visitNotes: row.visit_notes,
    visitedAt: row.visited_at,
    updatedAt: row.updated_at
  };
}

export class RouteRepository {
  private readonly db: DatabaseClient;

  constructor(db: DatabaseClient) {
    this.db = db;
  }

  async getCurrentRoute(ownerUserId: string): Promise<RouteWithStops | null> {
    const routeRow = await this.db.getFirstAsync<RouteRow>(
      'SELECT * FROM routes WHERE owner_user_id = ? ORDER BY route_date DESC LIMIT 1',
      [ownerUserId]
    );

    if (!routeRow) {
      return null;
    }

    const stopRows = await this.db.getAllAsync<RouteStopRow>(
      'SELECT * FROM route_stops WHERE owner_user_id = ? AND route_id = ? ORDER BY stop_order ASC',
      [ownerUserId, routeRow.id]
    );

    return {
      id: routeRow.id,
      ownerUserId: routeRow.owner_user_id,
      code: routeRow.code,
      name: routeRow.name,
      routeDate: routeRow.route_date,
      status: routeRow.status,
      updatedAt: routeRow.updated_at,
      stops: stopRows.map(mapRouteStopRow)
    };
  }
}
