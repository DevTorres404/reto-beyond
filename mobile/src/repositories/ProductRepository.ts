import type { DatabaseClient } from '../database/DatabaseClient';
import type { ProductRecord, RecordStatus } from './types';

interface ProductRow {
  id: string;
  owner_user_id: string;
  sku: string;
  name: string;
  description: string;
  unit: string;
  unit_price: number;
  status: RecordStatus;
  updated_at: string;
}

function mapProductRow(row: ProductRow): ProductRecord {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    sku: row.sku,
    name: row.name,
    description: row.description,
    unit: row.unit,
    unitPrice: Number(row.unit_price),
    status: row.status,
    updatedAt: row.updated_at
  };
}

export class ProductRepository {
  private readonly db: DatabaseClient;

  constructor(db: DatabaseClient) {
    this.db = db;
  }

  async list(ownerUserId: string): Promise<ProductRecord[]> {
    const rows = await this.db.getAllAsync<ProductRow>(
      'SELECT * FROM products WHERE owner_user_id = ? ORDER BY name ASC',
      [ownerUserId]
    );
    return rows.map(mapProductRow);
  }

  async search(ownerUserId: string, query: string): Promise<ProductRecord[]> {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      return this.list(ownerUserId);
    }

    const pattern = `%${trimmed}%`;
    const rows = await this.db.getAllAsync<ProductRow>(
      'SELECT * FROM products WHERE owner_user_id = ? AND (LOWER(name) LIKE LOWER(?) OR LOWER(sku) LIKE LOWER(?)) ORDER BY name ASC',
      [ownerUserId, pattern, pattern]
    );
    return rows.map(mapProductRow);
  }

  async getById(ownerUserId: string, productId: string): Promise<ProductRecord | null> {
    const row = await this.db.getFirstAsync<ProductRow>(
      'SELECT * FROM products WHERE owner_user_id = ? AND id = ?',
      [ownerUserId, productId]
    );
    return row ? mapProductRow(row) : null;
  }
}
