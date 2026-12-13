import type { SQLiteExecutor, SQLiteMigration } from '../types';

/**
 * Initial RutaStock SQLite schema (PRAGMA user_version = 1).
 * All operational tables are partitioned and indexed by owner_user_id to enforce
 * multi-user isolation (RF12). deliveries.idempotency_key maps 1:1 with the
 * HTTP idempotencyKey and pending_operations.client_operation_id.
 */
export const V001_INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS local_users_profile (
  user_id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('REPARTIDOR', 'ADMINISTRADOR')),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stores (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  reference TEXT,
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  zone TEXT NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id)
);
CREATE INDEX IF NOT EXISTS idx_stores_owner_name ON stores (owner_user_id, name);

CREATE TABLE IF NOT EXISTS products (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  unit TEXT NOT NULL,
  unit_price REAL NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id)
);
CREATE INDEX IF NOT EXISTS idx_products_owner_name ON products (owner_user_id, name);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  store_id TEXT NOT NULL,
  store_name TEXT NOT NULL,
  scheduled_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDIENTE', 'ENTREGADO', 'NO_ENTREGADO', 'INCIDENCIA')),
  total_amount REAL NOT NULL,
  notes TEXT,
  sync_origin TEXT NOT NULL DEFAULT 'SERVER_CONFIRMED' CHECK (sync_origin IN ('SERVER_CONFIRMED', 'LOCAL_PENDING')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id)
);
CREATE INDEX IF NOT EXISTS idx_orders_owner_status ON orders (owner_user_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_owner_store ON orders (owner_user_id, store_id);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_unit TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price REAL NOT NULL,
  line_subtotal REAL NOT NULL,
  PRIMARY KEY (owner_user_id, id),
  FOREIGN KEY (owner_user_id, order_id) REFERENCES orders (owner_user_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_order_items_owner_order ON order_items (owner_user_id, order_id);

CREATE TABLE IF NOT EXISTS routes (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  route_date TEXT NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id)
);

CREATE TABLE IF NOT EXISTS route_stops (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  route_id TEXT NOT NULL,
  store_id TEXT NOT NULL,
  store_name TEXT NOT NULL,
  store_address TEXT NOT NULL,
  order_id TEXT,
  order_number TEXT,
  order_status TEXT,
  stop_order INTEGER NOT NULL,
  visit_status TEXT NOT NULL CHECK (visit_status IN ('PENDIENTE', 'VISITADA', 'OMITIDA')),
  visit_notes TEXT,
  visited_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id),
  FOREIGN KEY (owner_user_id, route_id) REFERENCES routes (owner_user_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_route_stops_owner_order ON route_stops (owner_user_id, route_id, stop_order);

CREATE TABLE IF NOT EXISTS deliveries (
  id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  order_id TEXT NOT NULL,
  route_stop_id TEXT,
  result TEXT NOT NULL CHECK (result IN ('ENTREGADO', 'NO_ENTREGADO', 'INCIDENCIA')),
  recipient_name TEXT,
  notes TEXT,
  recorded_at TEXT NOT NULL,
  confirmed_at TEXT NOT NULL,
  PRIMARY KEY (owner_user_id, id),
  UNIQUE (owner_user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS sync_metadata (
  owner_user_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  last_sync_at TEXT,
  last_attempt_at TEXT,
  last_status TEXT NOT NULL CHECK (last_status IN ('IDLE', 'SUCCESS', 'ERROR')),
  last_error_code TEXT,
  last_error_message TEXT,
  PRIMARY KEY (owner_user_id, scope)
);

-- Reserved for optional Level 3 offline write queue (inactive when ENABLE_OFFLINE_WRITE_QUEUE=false)
CREATE TABLE IF NOT EXISTS pending_operations (
  client_operation_id TEXT PRIMARY KEY NOT NULL,
  owner_user_id TEXT NOT NULL,
  operation_type TEXT NOT NULL CHECK (operation_type IN ('CREATE_DELIVERY')),
  entity_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDIENTE', 'ENVIANDO', 'SINCRONIZADA', 'CONFLICTO', 'ERROR')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_ops_owner_status ON pending_operations (owner_user_id, status);
`;

export const v001InitialMigration: SQLiteMigration = {
  version: 1,
  name: 'v001_initial',
  async up(db: SQLiteExecutor): Promise<void> {
    await db.execAsync(V001_INITIAL_SCHEMA_SQL);
  }
};
