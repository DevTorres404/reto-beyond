export type SQLiteBindValue = string | number | null | Uint8Array;

export interface SQLiteRunResult {
  changes: number;
  lastInsertRowId: number;
}

/**
 * Minimal async SQLite executor interface compatible with expo-sqlite's
 * SQLiteDatabase async API and deterministic in-memory test doubles.
 */
export interface SQLiteExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params?: SQLiteBindValue[]): Promise<SQLiteRunResult>;
  getFirstAsync<T>(source: string, params?: SQLiteBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, params?: SQLiteBindValue[]): Promise<T[]>;
}

export interface SQLiteMigration {
  readonly version: number;
  readonly name: string;
  up(db: SQLiteExecutor): Promise<void>;
}
