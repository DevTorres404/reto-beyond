import type { SQLiteBindValue, SQLiteExecutor, SQLiteRunResult } from '../src/database/types';

type Row = Record<string, SQLiteBindValue>;

interface DatabaseSnapshot {
  userVersion: number;
  tables: Map<string, Row[]>;
  indexes: Set<string>;
}

function normalizeSql(sql: string): string {
  return sql
    .replace(/--[^\n]*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sqlLikeMatch(value: SQLiteBindValue, pattern: SQLiteBindValue): boolean {
  if (typeof value !== 'string' || typeof pattern !== 'string') {
    return false;
  }
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
  return new RegExp(`^${escaped}$`, 'i').test(value);
}

function splitTopLevel(input: string, separatorRegex: RegExp): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (ch === '(') {
      depth += 1;
      current += ch;
      i += 1;
      continue;
    }
    if (ch === ')') {
      depth -= 1;
      current += ch;
      i += 1;
      continue;
    }

    if (depth === 0) {
      const slice = input.slice(i);
      const match = slice.match(separatorRegex);
      if (match && match.index === 0) {
        parts.push(current.trim());
        current = '';
        i += match[0].length;
        continue;
      }
    }

    current += ch;
    i += 1;
  }

  if (current.trim().length > 0) {
    parts.push(current.trim());
  }

  return parts;
}

/**
 * Deterministic in-memory SQLite double for repository and FullSyncService tests.
 * Supports PRAGMA setup, BEGIN IMMEDIATE / COMMIT / ROLLBACK snapshots,
 * INSERT [OR REPLACE], UPDATE, DELETE, and SELECT with WHERE/AND/OR/LIKE/ORDER BY/GROUP BY.
 */
export class InMemorySQLiteDouble implements SQLiteExecutor {
  public journalMode = 'delete';
  public foreignKeys = false;
  public userVersion = 0;
  public executedStatements: string[] = [];
  public inTransaction = false;
  public failOnInsertTable: string | null = null;
  public failOnDeleteTable: string | null = null;

  private tables = new Map<string, Row[]>();
  private tablePrimaryKeys = new Map<string, string[]>();
  private indexes = new Set<string>();
  private snapshot: DatabaseSnapshot | null = null;

  public getRows(tableName: string): Row[] {
    return (this.tables.get(tableName) ?? []).map((row) => ({ ...row }));
  }

  async execAsync(source: string): Promise<void> {
    const statements = source
      .split(';')
      .map((s) => normalizeSql(s))
      .filter((s) => s.length > 0);

    for (const stmt of statements) {
      this.executedStatements.push(stmt);
      this.applyStatement(stmt, []);
    }
  }

  async runAsync(source: string, params: SQLiteBindValue[] = []): Promise<SQLiteRunResult> {
    const stmt = normalizeSql(source);
    this.executedStatements.push(stmt);
    return this.applyStatement(stmt, params);
  }

  async getFirstAsync<T>(source: string, params: SQLiteBindValue[] = []): Promise<T | null> {
    const stmt = normalizeSql(source);
    this.executedStatements.push(stmt);

    if (/^PRAGMA\s+user_version$/i.test(stmt)) {
      return { user_version: this.userVersion } as unknown as T;
    }

    const rows = this.selectRows(stmt, params);
    return (rows[0] as unknown as T) ?? null;
  }

  async getAllAsync<T>(source: string, params: SQLiteBindValue[] = []): Promise<T[]> {
    const stmt = normalizeSql(source);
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

  private parsePrimaryKeys(createTableBody: string): string[] {
    const compositeMatch = createTableBody.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i);
    if (compositeMatch) {
      return compositeMatch[1].split(',').map((col) => col.trim());
    }
    const inlineMatch = createTableBody.match(/([a-z_]+)\s+[A-Z]+\s+PRIMARY\s+KEY/i);
    if (inlineMatch) {
      return [inlineMatch[1].trim()];
    }
    return [];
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

    const createTableMatch = stmt.match(/^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([a-z_]+)\s*\((.+)\)$/i);
    if (createTableMatch) {
      const tableName = createTableMatch[1];
      if (!this.tables.has(tableName)) {
        this.tables.set(tableName, []);
      }
      this.tablePrimaryKeys.set(tableName, this.parsePrimaryKeys(createTableMatch[2]));
      return { changes: 0, lastInsertRowId: 0 };
    }

    const createIndexMatch = stmt.match(/^CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+([a-z_]+)\s+ON\s+/i);
    if (createIndexMatch) {
      this.indexes.add(createIndexMatch[1]);
      return { changes: 0, lastInsertRowId: 0 };
    }

    const insertMatch = stmt.match(
      /^INSERT\s+(OR\s+REPLACE\s+)?INTO\s+([a-z_]+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)$/i
    );
    if (insertMatch) {
      const isReplace = Boolean(insertMatch[1]);
      const tableName = insertMatch[2];
      if (this.failOnInsertTable === tableName) {
        throw new Error(`Simulated SQLite failure inserting into ${tableName}`);
      }
      const table = this.tables.get(tableName);
      if (!table) {
        throw new Error(`No such table: ${tableName}`);
      }
      const columns = insertMatch[3].split(',').map((col) => col.trim());
      const valueTokens = insertMatch[4].split(',').map((tok) => tok.trim());
      const row: Row = {};
      let paramIndex = 0;
      columns.forEach((col, index) => {
        const token = valueTokens[index];
        if (token === '?') {
          row[col] = params[paramIndex] ?? null;
          paramIndex += 1;
        } else if (/^'[^']*'$/.test(token)) {
          row[col] = token.slice(1, -1);
        } else if (/^NULL$/i.test(token)) {
          row[col] = null;
        } else if (!Number.isNaN(Number(token))) {
          row[col] = Number(token);
        } else {
          row[col] = null;
        }
      });

      const pkCols = this.tablePrimaryKeys.get(tableName) ?? [];
      if (pkCols.length > 0) {
        const existingIdx = table.findIndex((existing) =>
          pkCols.every((pk) => existing[pk] === row[pk])
        );
        if (existingIdx >= 0) {
          if (isReplace) {
            table[existingIdx] = row;
            return { changes: 1, lastInsertRowId: existingIdx + 1 };
          }
          throw new Error(`UNIQUE constraint failed on ${tableName}`);
        }
      }

      table.push(row);
      return { changes: 1, lastInsertRowId: table.length };
    }

    const updateMatch = stmt.match(/^UPDATE\s+([a-z_]+)\s+SET\s+(.+?)\s+WHERE\s+(.+)$/i);
    if (updateMatch) {
      const tableName = updateMatch[1];
      const setClause = updateMatch[2];
      const whereClause = updateMatch[3];
      const table = this.tables.get(tableName);
      if (!table) {
        throw new Error(`No such table: ${tableName}`);
      }

      const assignments = setClause.split(',').map((part) => part.trim());
      let paramCursor = 0;
      const updates: Array<{ col: string; value: SQLiteBindValue }> = [];

      for (const assignment of assignments) {
        const [rawCol, rawVal] = assignment.split('=').map((s) => s.trim());
        if (rawVal === '?') {
          updates.push({ col: rawCol, value: params[paramCursor] ?? null });
          paramCursor += 1;
        } else if (/^'[^']*'$/.test(rawVal)) {
          updates.push({ col: rawCol, value: rawVal.slice(1, -1) });
        } else if (/^NULL$/i.test(rawVal)) {
          updates.push({ col: rawCol, value: null });
        } else if (!Number.isNaN(Number(rawVal))) {
          updates.push({ col: rawCol, value: Number(rawVal) });
        }
      }

      const whereParams = params.slice(paramCursor);
      let changes = 0;
      for (const row of table) {
        if (this.evaluateWhere(row, whereClause, whereParams)) {
          for (const upd of updates) {
            row[upd.col] = upd.value;
          }
          changes += 1;
        }
      }
      return { changes, lastInsertRowId: 0 };
    }

    const deleteMatch = stmt.match(/^DELETE\s+FROM\s+([a-z_]+)(?:\s+WHERE\s+(.+))?$/i);
    if (deleteMatch) {
      const tableName = deleteMatch[1];
      const whereClause = deleteMatch[2];
      if (this.failOnDeleteTable === tableName) {
        throw new Error(`Simulated SQLite failure deleting from ${tableName}`);
      }
      const table = this.tables.get(tableName);
      if (!table) {
        throw new Error(`No such table: ${tableName}`);
      }
      const before = table.length;
      const remaining = whereClause
        ? table.filter((row) => !this.evaluateWhere(row, whereClause, params))
        : [];
      this.tables.set(tableName, remaining);
      return { changes: before - remaining.length, lastInsertRowId: 0 };
    }

    throw new Error(`Unsupported SQL in test double: ${stmt}`);
  }

  private selectRows(stmt: string, params: SQLiteBindValue[]): Row[] {
    const match = stmt.match(
      /^SELECT\s+(.+?)\s+FROM\s+([a-z_]+)(?:\s+WHERE\s+(.+?))?(?:\s+GROUP\s+BY\s+([a-z_]+))?(?:\s+ORDER\s+BY\s+(.+?))?(?:\s+LIMIT\s+(\d+))?$/i
    );
    if (!match) {
      throw new Error(`Unsupported SELECT in test double: ${stmt}`);
    }

    const selectCols = match[1].trim();
    const tableName = match[2];
    const whereClause = match[3]?.trim();
    const groupByCol = match[4]?.trim();
    const orderByClause = match[5]?.trim();
    const limit = match[6] ? Number(match[6]) : undefined;

    const table = this.tables.get(tableName);
    if (!table) {
      throw new Error(`No such table: ${tableName}`);
    }

    let rows = whereClause
      ? table.filter((row) => this.evaluateWhere(row, whereClause, params))
      : [...table];

    if (groupByCol) {
      const groups = new Map<SQLiteBindValue, Row[]>();
      for (const row of rows) {
        const key = row[groupByCol] ?? null;
        const list = groups.get(key) ?? [];
        list.push(row);
        groups.set(key, list);
      }

      const countAliasMatch = selectCols.match(/COUNT\(\*\)\s+AS\s+([a-z_]+)/i);
      const countAlias = countAliasMatch ? countAliasMatch[1] : 'count';

      rows = Array.from(groups.entries()).map(([key, groupedRows]) => ({
        [groupByCol]: key,
        [countAlias]: groupedRows.length
      }));
    }

    if (orderByClause) {
      const orderSpecs = orderByClause.split(',').map((spec) => {
        const parts = spec.trim().split(/\s+/);
        return {
          col: parts[0],
          dir: (parts[1] ?? 'ASC').toUpperCase() === 'DESC' ? -1 : 1
        };
      });

      rows = [...rows].sort((a, b) => {
        for (const spec of orderSpecs) {
          const av = a[spec.col];
          const bv = b[spec.col];
          if (av === bv) {
            continue;
          }
          if (av === null || av === undefined) {
            return -1 * spec.dir;
          }
          if (bv === null || bv === undefined) {
            return 1 * spec.dir;
          }
          if (typeof av === 'number' && typeof bv === 'number') {
            return (av - bv) * spec.dir;
          }
          return String(av).localeCompare(String(bv)) * spec.dir;
        }
        return 0;
      });
    }

    if (limit !== undefined) {
      rows = rows.slice(0, limit);
    }

    return rows.map((row) => ({ ...row }));
  }

  private evaluateWhere(row: Row, whereClause: string, params: SQLiteBindValue[]): boolean {
    const cursor = { index: 0 };
    return this.evaluateExpression(row, whereClause.trim(), params, cursor);
  }

  private evaluateExpression(
    row: Row,
    expr: string,
    params: SQLiteBindValue[],
    cursor: { index: number }
  ): boolean {
    let trimmed = expr.trim();
    while (trimmed.startsWith('(') && trimmed.endsWith(')') && this.isWrappedByParens(trimmed)) {
      trimmed = trimmed.slice(1, -1).trim();
    }

    const orParts = splitTopLevel(trimmed, /^OR\b/i);
    if (orParts.length > 1) {
      let result = false;
      for (const part of orParts) {
        const partResult = this.evaluateExpression(row, part, params, cursor);
        result = result || partResult;
      }
      return result;
    }

    const andParts = splitTopLevel(trimmed, /^AND\b/i);
    if (andParts.length > 1) {
      let result = true;
      for (const part of andParts) {
        const partResult = this.evaluateExpression(row, part, params, cursor);
        result = result && partResult;
      }
      return result;
    }

    const likeMatch = trimmed.match(/^(?:LOWER\(([a-z_]+)\)|([a-z_]+))\s+LIKE\s+(?:LOWER\(\?\)|\?)$/i);
    if (likeMatch) {
      const col = likeMatch[1] ?? likeMatch[2];
      const pattern = params[cursor.index];
      cursor.index += 1;
      return sqlLikeMatch(row[col], pattern);
    }

    const eqParamMatch = trimmed.match(/^([a-z_]+)\s*=\s*\?$/i);
    if (eqParamMatch) {
      const col = eqParamMatch[1];
      const value = params[cursor.index];
      cursor.index += 1;
      return row[col] === value;
    }

    const eqLiteralMatch = trimmed.match(/^([a-z_]+)\s*=\s*'([^']*)'$/i);
    if (eqLiteralMatch) {
      const col = eqLiteralMatch[1];
      return row[col] === eqLiteralMatch[2];
    }

    throw new Error(`Unsupported WHERE clause in test double: ${trimmed}`);
  }

  private isWrappedByParens(expr: string): boolean {
    let depth = 0;
    for (let i = 0; i < expr.length; i += 1) {
      if (expr[i] === '(') {
        depth += 1;
      } else if (expr[i] === ')') {
        depth -= 1;
        if (depth === 0 && i < expr.length - 1) {
          return false;
        }
      }
    }
    return depth === 0;
  }
}
