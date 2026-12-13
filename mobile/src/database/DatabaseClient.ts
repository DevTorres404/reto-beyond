import * as SQLite from 'expo-sqlite';
import { v001InitialMigration } from './migrations/v001_initial';
import type { SQLiteBindValue, SQLiteExecutor, SQLiteMigration, SQLiteRunResult } from './types';

export const DEFAULT_DATABASE_NAME = 'rutastock.db';

const DEFAULT_MIGRATIONS: readonly SQLiteMigration[] = [v001InitialMigration];

/**
 * Transactional SQLite client with WAL mode, foreign key enforcement,
 * PRAGMA user_version migrations, and BEGIN IMMEDIATE ... COMMIT / ROLLBACK.
 */
export class DatabaseClient implements SQLiteExecutor {
  private readonly executor: SQLiteExecutor;
  private readonly migrations: readonly SQLiteMigration[];

  constructor(executor: SQLiteExecutor, migrations: readonly SQLiteMigration[] = DEFAULT_MIGRATIONS) {
    this.executor = executor;
    this.migrations = migrations;
  }

  static async open(databaseName: string = DEFAULT_DATABASE_NAME): Promise<DatabaseClient> {
    const db = await SQLite.openDatabaseAsync(databaseName);
    const adapter: SQLiteExecutor = {
      execAsync: (source) => db.execAsync(source),
      runAsync: async (source, params = []) => {
        const result = await db.runAsync(source, params);
        return {
          changes: result.changes,
          lastInsertRowId: result.lastInsertRowId
        };
      },
      getFirstAsync: <T>(source: string, params: SQLiteBindValue[] = []) =>
        db.getFirstAsync<T>(source, params),
      getAllAsync: <T>(source: string, params: SQLiteBindValue[] = []) =>
        db.getAllAsync<T>(source, params)
    };

    const client = new DatabaseClient(adapter);
    await client.initialize();
    return client;
  }

  async initialize(): Promise<void> {
    await this.executor.execAsync('PRAGMA journal_mode = WAL;');
    await this.executor.execAsync('PRAGMA foreign_keys = ON;');

    const versionRow = await this.executor.getFirstAsync<{ user_version: number }>(
      'PRAGMA user_version'
    );
    const currentVersion = versionRow?.user_version ?? 0;

    const pendingMigrations = [...this.migrations]
      .filter((migration) => migration.version > currentVersion)
      .sort((a, b) => a.version - b.version);

    for (const migration of pendingMigrations) {
      await this.runInTransaction(async (tx) => {
        await migration.up(tx);
        await tx.execAsync(`PRAGMA user_version = ${migration.version};`);
      });
    }
  }

  async runInTransaction<T>(fn: (tx: SQLiteExecutor) => Promise<T>): Promise<T> {
    await this.executor.execAsync('BEGIN IMMEDIATE');
    try {
      const result = await fn(this.executor);
      await this.executor.execAsync('COMMIT');
      return result;
    } catch (error) {
      try {
        await this.executor.execAsync('ROLLBACK');
      } catch {
        // Preserve the original transaction error when rollback also fails.
      }
      throw error;
    }
  }

  execAsync(source: string): Promise<void> {
    return this.executor.execAsync(source);
  }

  runAsync(source: string, params: SQLiteBindValue[] = []): Promise<SQLiteRunResult> {
    return this.executor.runAsync(source, params);
  }

  getFirstAsync<T>(source: string, params: SQLiteBindValue[] = []): Promise<T | null> {
    return this.executor.getFirstAsync<T>(source, params);
  }

  getAllAsync<T>(source: string, params: SQLiteBindValue[] = []): Promise<T[]> {
    return this.executor.getAllAsync<T>(source, params);
  }
}
