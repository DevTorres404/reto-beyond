import type { DatabaseClient } from '../database/DatabaseClient';
import type { RecordStatus, StoreRecord } from './types';

interface StoreRow {
  id: string;
  owner_user_id: string;
  code: string;
  name: string;
  address: string;
  reference: string | null;
  contact_name: string;
  contact_phone: string;
  zone: string;
  status: RecordStatus;
  updated_at: string;
}

export function mapStoreRow(row: StoreRow): StoreRecord {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    code: row.code,
    name: row.name,
    address: row.address,
    reference: row.reference,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    zone: row.zone,
    status: row.status,
    updatedAt: row.updated_at
  };
}

export class StoreRepository {
  private readonly db: DatabaseClient;

  constructor(db: DatabaseClient) {
    this.db = db;
  }

  async list(ownerUserId: string): Promise<StoreRecord[]> {
    const rows = await this.db.getAllAsync<StoreRow>(
      'SELECT * FROM stores WHERE owner_user_id = ? ORDER BY name ASC',
      [ownerUserId]
    );
    return rows.map(mapStoreRow);
  }

  async search(ownerUserId: string, query: string): Promise<StoreRecord[]> {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      return this.list(ownerUserId);
    }

    const pattern = `%${trimmed}%`;
    const rows = await this.db.getAllAsync<StoreRow>(
      'SELECT * FROM stores WHERE owner_user_id = ? AND (LOWER(name) LIKE LOWER(?) OR LOWER(code) LIKE LOWER(?) OR LOWER(zone) LIKE LOWER(?)) ORDER BY name ASC',
      [ownerUserId, pattern, pattern, pattern]
    );
    return rows.map(mapStoreRow);
  }

  async getById(ownerUserId: string, storeId: string): Promise<StoreRecord | null> {
    const row = await this.db.getFirstAsync<StoreRow>(
      'SELECT * FROM stores WHERE owner_user_id = ? AND id = ?',
      [ownerUserId, storeId]
    );
    return row ? mapStoreRow(row) : null;
  }
}
