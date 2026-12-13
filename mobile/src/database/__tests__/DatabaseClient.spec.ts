import { DatabaseClient } from '../DatabaseClient';
import { UserPurgeDao } from '../UserPurgeDao';
import type { SQLiteBindValue, SQLiteExecutor, SQLiteMigration, SQLiteRunResult } from '../types';

type Row = Record<string, SQLiteBindValue>;

interface DatabaseSnapshot {
  userVersion: number;
  tables: Map<string, Row[]>;
  indexes: Set<string>;
}

/**
 * Deterministic in-memory SQLite double that enforces PRAGMA user_version,
 * journal_mode, foreign_keys, BEGIN IMMEDIATE / COMMIT / ROLLBACK snapshots,
 * and basic DDL/DML operations used by DatabaseClient and UserPurgeDao tests.
 */
class InMemorySQLiteDouble implements SQLiteExecutor {
  public journalMode = 'delete';
  public foreignKeys = false;
  public userVersion = 0;
  public executedStatements: string[] = [];
  public inTransaction = false;
  public failOnDeleteTable: string | null = null;

  private tables = new Map<string, Row[]>();
  private indexes = new Set<string>();
  private snapshot: DatabaseSnapshot | null = null;

  public getTableNames(): string[] {
    return Array.from(this.tables.keys());
  }

  public getIndexNames(): string[] {
    return Array.from(this.indexes.values());
  }

  public getRows(tableName: string): Row[] {
    return (this.tables.get(tableName) ?? []).map((row) => ({ ...row }));
  }

  async execAsync(source: string): Promise<void> {
    const statements = source
      .split(';')
      .map((s) => s.replace(/--[^\n]*/g, '').trim())
      .filter((s) => s.length > 0);

    for (const stmt of statements) {
      this.executedStatements.push(stmt);
      this.applyStatement(stmt, []);
    }
  }

  async runAsync(source: string, params: SQLiteBindValue[] = []): Promise<SQLiteRunResult> {
    const stmt = source.replace(/--[^\n]*/g, '').trim();
    this.executedStatements.push(stmt);
    return this.applyStatement(stmt, params);
  }

  async getFirstAsync<T>(source: string, params: SQLiteBindValue[] = []): Promise<T | null> {
    const stmt = source.replace(/--[^\n]*/g, '').trim();
    this.executedStatements.push(stmt);

    if (/^PRAGMA\s+user_version$/i.test(stmt)) {
      return { user_version: this.userVersion } as unknown as T;
    }

    const rows = this.selectRows(stmt, params);
    return (rows[0] as unknown as T) ?? null;
  }

  async getAllAsync<T>(source: string, params: SQLiteBindValue[] = []): Promise<T[]> {
    const stmt = source.replace(/--[^\n]*/g, '').trim();
    this.executedStatements.push(stmt);
    return this.selectRows(stmt, params) as unknown as T[];
  }

  private cloneTables(source: Map<string, Row[]>): Map<string, Row[]> {
    const cloned = new Map<string, Row[]>();
    for (const [tableName, rows] of source.entries()) {
      cloned.set(
        tableName,
        rows.map((row) => ({ ...row }))
      );
    }
    return cloned;
  }

  private applyStatement(stmt: string, params: SQLiteBindValue[]): SQLiteRunResult {
    if (/^PRAGMA\s+journal_mode\s*=\s*WAL$/i.test(stmt)) {
      this.journalMode = 'wal';
      return { changes: 0, lastInsertRowId: 0 };
    }

    if (/^PRAGMA\s+foreign_keys\s*=\s*ON$/i.test(stmt)) {
      this.foreignKeys = true;
      return { changes: 0, lastInsertRowId: 0 };
    }

    const userVersionMatch = stmt.match(/^PRAGMA\s+user_version\s*=\s*(\d+)$/i);
    if (userVersionMatch) {
      this.userVersion = Number(userVersionMatch[1]);
      return { changes: 0, lastInsertRowId: 0 };
    }

    if (/^BEGIN\s+IMMEDIATE(?:\s+TRANSACTION)?$/i.test(stmt)) {
      if (this.inTransaction) {
        throw new Error('Cannot start a transaction within a transaction');
      }
      this.inTransaction = true;
      this.snapshot = {
        userVersion: this.userVersion,
        tables: this.cloneTables(this.tables),
        indexes: new Set(this.indexes)
      };
      return { changes: 0, lastInsertRowId: 0 };
    }

    if (/^COMMIT$/i.test(stmt)) {
      if (!this.inTransaction) {
        throw new Error('Cannot commit without an active transaction');
      }
      this.inTransaction = false;
      this.snapshot = null;
      return { changes: 0, lastInsertRowId: 0 };
    }

    if (/^ROLLBACK$/i.test(stmt)) {
      if (!this.inTransaction || !this.snapshot) {
        throw new Error('Cannot rollback without an active transaction');
      }
      this.userVersion = this.snapshot.userVersion;
      this.tables = this.snapshot.tables;
      this.indexes = this.snapshot.indexes;
      this.inTransaction = false;
      this.snapshot = null;
      return { changes: 0, lastInsertRowId: 0 };
    }

    const createTableMatch = stmt.match(/^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([a-z_]+)\s*\(/i);
    if (createTableMatch) {
      const tableName = createTableMatch[1];
      if (!this.tables.has(tableName)) {
        this.tables.set(tableName, []);
      }
      return { changes: 0, lastInsertRowId: 0 };
    }

    const createIndexMatch = stmt.match(/^CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+([a-z_]+)\s+ON\s+/i);
    if (createIndexMatch) {
      this.indexes.add(createIndexMatch[1]);
      return { changes: 0, lastInsertRowId: 0 };
    }

    const insertMatch = stmt.match(
      /^INSERT\s+INTO\s+([a-z_]+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)$/i
    );
    if (insertMatch) {
      const tableName = insertMatch[1];
      const table = this.tables.get(tableName);
      if (!table) {
        throw new Error(`No such table: ${tableName}`);
      }
      const columns = insertMatch[2].split(',').map((col) => col.trim());
      const row: Row = {};
      columns.forEach((col, index) => {
        row[col] = params[index] ?? null;
      });
      table.push(row);
      return { changes: 1, lastInsertRowId: table.length };
    }

    const deleteMatch = stmt.match(/^DELETE\s+FROM\s+([a-z_]+)\s+WHERE\s+([a-z_]+)\s*=\s*\?$/i);
    if (deleteMatch) {
      const tableName = deleteMatch[1];
      const filterColumn = deleteMatch[2];
      if (this.failOnDeleteTable === tableName) {
        throw new Error(`Simulated SQLite failure deleting from ${tableName}`);
      }
      const table = this.tables.get(tableName);
      if (!table) {
        throw new Error(`No such table: ${tableName}`);
      }
      const filterValue = params[0];
      const before = table.length;
      const remaining = table.filter((row) => row[filterColumn] !== filterValue);
      this.tables.set(tableName, remaining);
      return { changes: before - remaining.length, lastInsertRowId: 0 };
    }

    throw new Error(`Unsupported SQL in test double: ${stmt}`);
  }

  private selectRows(stmt: string, params: SQLiteBindValue[]): Row[] {
    const selectWhereMatch = stmt.match(
      /^SELECT\s+\*\s+FROM\s+([a-z_]+)\s+WHERE\s+([a-z_]+)\s*=\s*\?$/i
    );
    if (selectWhereMatch) {
      const tableName = selectWhereMatch[1];
      const filterColumn = selectWhereMatch[2];
      const table = this.tables.get(tableName);
      if (!table) {
        throw new Error(`No such table: ${tableName}`);
      }
      return table
        .filter((row) => row[filterColumn] === params[0])
        .map((row) => ({ ...row }));
    }

    const selectAllMatch = stmt.match(/^SELECT\s+\*\s+FROM\s+([a-z_]+)$/i);
    if (selectAllMatch) {
      const tableName = selectAllMatch[1];
      const table = this.tables.get(tableName);
      if (!table) {
        throw new Error(`No such table: ${tableName}`);
      }
      return table.map((row) => ({ ...row }));
    }

    throw new Error(`Unsupported SELECT in test double: ${stmt}`);
  }
}

describe('DatabaseClient & UserPurgeDao', () => {
  const expectedTables = [
    'local_users_profile',
    'stores',
    'products',
    'orders',
    'order_items',
    'routes',
    'route_stops',
    'deliveries',
    'sync_metadata',
    'pending_operations'
  ];

  const expectedIndexes = [
    'idx_stores_owner_name',
    'idx_products_owner_name',
    'idx_orders_owner_status',
    'idx_orders_owner_store',
    'idx_order_items_owner_order',
    'idx_route_stops_owner_order',
    'idx_pending_ops_owner_status'
  ];

  it('enables WAL and foreign_keys and runs v001 migration setting PRAGMA user_version = 1', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const client = new DatabaseClient(sqlite);

    await client.initialize();

    expect(sqlite.journalMode).toBe('wal');
    expect(sqlite.foreignKeys).toBe(true);
    expect(sqlite.userVersion).toBe(1);
    expect(sqlite.getTableNames()).toEqual(expect.arrayContaining(expectedTables));
    expect(sqlite.getIndexNames()).toEqual(expect.arrayContaining(expectedIndexes));
  });

  it('does not re-run v001 migration when PRAGMA user_version is already up to date', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const client = new DatabaseClient(sqlite);

    await client.initialize();
    const statementCountAfterFirstInit = sqlite.executedStatements.length;

    await client.initialize();

    const newStatements = sqlite.executedStatements.slice(statementCountAfterFirstInit);
    expect(newStatements.some((s) => /^CREATE\s+TABLE/i.test(s))).toBe(false);
    expect(sqlite.userVersion).toBe(1);
  });

  it('rolls back cleanly and keeps previous user_version if a migration fails', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const failingMigration: SQLiteMigration = {
      version: 1,
      name: 'v001_broken',
      up: async (db) => {
        await db.execAsync('CREATE TABLE IF NOT EXISTS stores (id TEXT PRIMARY KEY NOT NULL)');
        throw new Error('Simulated migration DDL failure');
      }
    };
    const client = new DatabaseClient(sqlite, [failingMigration]);

    await expect(client.initialize()).rejects.toThrow('Simulated migration DDL failure');
    expect(sqlite.userVersion).toBe(0);
    expect(sqlite.inTransaction).toBe(false);
    expect(sqlite.getTableNames()).toEqual([]);
  });

  it('commits atomic writes inside BEGIN IMMEDIATE ... COMMIT', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const client = new DatabaseClient(sqlite);
    await client.initialize();

    const result = await client.runInTransaction(async (tx) => {
      await tx.runAsync(
        'INSERT INTO stores (id, owner_user_id, code, name, address, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          'store-1',
          'user-1',
          'ST-001',
          'Corner Market',
          '123 Main St',
          'Ana Lopez',
          '555-0100',
          'North',
          'ACTIVO',
          '2026-04-01T10:00:00Z'
        ]
      );
      return 'ok';
    });

    expect(result).toBe('ok');
    expect(sqlite.inTransaction).toBe(false);
    expect(sqlite.executedStatements).toContain('BEGIN IMMEDIATE');
    expect(sqlite.executedStatements).toContain('COMMIT');
    expect(sqlite.getRows('stores')).toHaveLength(1);
  });

  it('rolls back all writes when an error occurs mid-transaction leaving zero partial writes', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const client = new DatabaseClient(sqlite);
    await client.initialize();

    await expect(
      client.runInTransaction(async (tx) => {
        await tx.runAsync(
          'INSERT INTO stores (id, owner_user_id, code, name, address, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            'store-1',
            'user-1',
            'ST-001',
            'Corner Market',
            '123 Main St',
            'Ana Lopez',
            '555-0100',
            'North',
            'ACTIVO',
            '2026-04-01T10:00:00Z'
          ]
        );
        throw new Error('Mid-transaction write failure');
      })
    ).rejects.toThrow('Mid-transaction write failure');

    expect(sqlite.inTransaction).toBe(false);
    expect(sqlite.executedStatements).toContain('ROLLBACK');
    expect(sqlite.getRows('stores')).toHaveLength(0);
  });

  it('isolates records by owner_user_id across users', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const client = new DatabaseClient(sqlite);
    await client.initialize();

    await client.runInTransaction(async (tx) => {
      await tx.runAsync(
        'INSERT INTO stores (id, owner_user_id, code, name, address, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          'store-a',
          'user-a',
          'ST-A',
          'Alpha Store',
          '10 Ave',
          'Carlos',
          '555-1111',
          'North',
          'ACTIVO',
          '2026-04-01T10:00:00Z'
        ]
      );
      await tx.runAsync(
        'INSERT INTO stores (id, owner_user_id, code, name, address, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          'store-b',
          'user-b',
          'ST-B',
          'Beta Store',
          '20 Ave',
          'Elena',
          '555-2222',
          'South',
          'ACTIVO',
          '2026-04-01T10:00:00Z'
        ]
      );
    });

    const userAStores = await client.getAllAsync<{ id: string; owner_user_id: string }>(
      'SELECT * FROM stores WHERE owner_user_id = ?',
      ['user-a']
    );
    const userBStores = await client.getAllAsync<{ id: string; owner_user_id: string }>(
      'SELECT * FROM stores WHERE owner_user_id = ?',
      ['user-b']
    );

    expect(userAStores).toHaveLength(1);
    expect(userAStores[0].id).toBe('store-a');
    expect(userBStores).toHaveLength(1);
    expect(userBStores[0].id).toBe('store-b');
  });

  it('purges all rows for a target user across every table while preserving other users', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const client = new DatabaseClient(sqlite);
    const purgeDao = new UserPurgeDao(client);
    await client.initialize();

    const seedUser = async (userId: string) => {
      await client.runInTransaction(async (tx) => {
        await tx.runAsync(
          'INSERT INTO local_users_profile (user_id, email, full_name, phone, role, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [userId, `${userId}@rutastock.local`, `Driver ${userId}`, '555-0000', 'REPARTIDOR', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO stores (id, owner_user_id, code, name, address, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [`store-${userId}`, userId, `ST-${userId}`, 'Store', 'Addr', 'Contact', '555', 'Zone', 'ACTIVO', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO products (id, owner_user_id, sku, name, description, unit, unit_price, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [`prod-${userId}`, userId, `SKU-${userId}`, 'Product', 'Desc', 'UNIT', 10.5, 'ACTIVO', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO orders (id, owner_user_id, order_number, store_id, store_name, scheduled_date, status, total_amount, sync_origin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [`order-${userId}`, userId, `ORD-${userId}`, `store-${userId}`, 'Store', '2026-04-01', 'PENDIENTE', 100, 'SERVER_CONFIRMED', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO order_items (id, owner_user_id, order_id, product_id, product_sku, product_name, product_unit, quantity, unit_price, line_subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [`item-${userId}`, userId, `order-${userId}`, `prod-${userId}`, `SKU-${userId}`, 'Product', 'UNIT', 2, 10.5, 21]
        );
        await tx.runAsync(
          'INSERT INTO routes (id, owner_user_id, code, name, route_date, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [`route-${userId}`, userId, `RT-${userId}`, 'Route', '2026-04-01', 'EN_PROGRESO', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO route_stops (id, owner_user_id, route_id, store_id, store_name, store_address, order_id, stop_order, visit_status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [`stop-${userId}`, userId, `route-${userId}`, `store-${userId}`, 'Store', 'Addr', `order-${userId}`, 1, 'PENDIENTE', '2026-04-01T10:00:00Z']
        );
        await tx.runAsync(
          'INSERT INTO deliveries (id, owner_user_id, idempotency_key, order_id, route_stop_id, result, recipient_name, recorded_at, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [`deliv-${userId}`, userId, `idem-${userId}`, `order-${userId}`, `stop-${userId}`, 'ENTREGADO', 'Receiver', '2026-04-01T10:00:00Z', '2026-04-01T10:01:00Z']
        );
        await tx.runAsync(
          'INSERT INTO sync_metadata (owner_user_id, scope, last_sync_at, last_status) VALUES (?, ?, ?, ?)',
          [userId, 'FULL', '2026-04-01T10:00:00Z', 'SUCCESS']
        );
        await tx.runAsync(
          'INSERT INTO pending_operations (client_operation_id, owner_user_id, operation_type, entity_id, payload_json, status, retry_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [`op-${userId}`, userId, 'CREATE_DELIVERY', `order-${userId}`, '{}', 'PENDIENTE', 0, '2026-04-01T10:00:00Z', '2026-04-01T10:00:00Z']
        );
      });
    };

    await seedUser('user-outgoing');
    await seedUser('user-remaining');

    await purgeDao.purgeUserData('user-outgoing');

    for (const table of expectedTables) {
      const ownerCol = table === 'local_users_profile' ? 'user_id' : 'owner_user_id';
      const outgoingRows = await client.getAllAsync(
        `SELECT * FROM ${table} WHERE ${ownerCol} = ?`,
        ['user-outgoing']
      );
      const remainingRows = await client.getAllAsync(
        `SELECT * FROM ${table} WHERE ${ownerCol} = ?`,
        ['user-remaining']
      );

      expect(outgoingRows).toHaveLength(0);
      expect(remainingRows).toHaveLength(1);
    }
  });

  it('rolls back UserPurgeDao if a delete fails mid-purge', async () => {
    const sqlite = new InMemorySQLiteDouble();
    const client = new DatabaseClient(sqlite);
    const purgeDao = new UserPurgeDao(client);
    await client.initialize();

    await client.runInTransaction(async (tx) => {
      await tx.runAsync(
        'INSERT INTO local_users_profile (user_id, email, full_name, role, updated_at) VALUES (?, ?, ?, ?, ?)',
        ['user-1', 'u1@rutastock.local', 'Driver One', 'REPARTIDOR', '2026-04-01T10:00:00Z']
      );
      await tx.runAsync(
        'INSERT INTO stores (id, owner_user_id, code, name, address, contact_name, contact_phone, zone, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ['store-1', 'user-1', 'ST-1', 'Store', 'Addr', 'Contact', '555', 'Zone', 'ACTIVO', '2026-04-01T10:00:00Z']
      );
    });

    sqlite.failOnDeleteTable = 'local_users_profile';

    await expect(purgeDao.purgeUserData('user-1')).rejects.toThrow(
      'Simulated SQLite failure deleting from local_users_profile'
    );

    expect(sqlite.getRows('stores')).toHaveLength(1);
    expect(sqlite.getRows('local_users_profile')).toHaveLength(1);
  });
});
