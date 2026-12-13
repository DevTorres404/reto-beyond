import type { DatabaseClient } from './DatabaseClient';

interface UserScopedTable {
  readonly table: string;
  readonly ownerColumn: 'owner_user_id' | 'user_id';
}

/**
 * Ordered child-before-parent so foreign key constraints are respected
 * when purging all local records for a specific user inside one transaction.
 */
const USER_SCOPED_TABLES: readonly UserScopedTable[] = [
  { table: 'pending_operations', ownerColumn: 'owner_user_id' },
  { table: 'deliveries', ownerColumn: 'owner_user_id' },
  { table: 'order_items', ownerColumn: 'owner_user_id' },
  { table: 'route_stops', ownerColumn: 'owner_user_id' },
  { table: 'orders', ownerColumn: 'owner_user_id' },
  { table: 'routes', ownerColumn: 'owner_user_id' },
  { table: 'stores', ownerColumn: 'owner_user_id' },
  { table: 'products', ownerColumn: 'owner_user_id' },
  { table: 'sync_metadata', ownerColumn: 'owner_user_id' },
  { table: 'local_users_profile', ownerColumn: 'user_id' }
];

export class UserPurgeDao {
  private readonly db: DatabaseClient;

  constructor(db: DatabaseClient) {
    this.db = db;
  }

  async purgeUserData(ownerUserId: string): Promise<void> {
    await this.db.runInTransaction(async (tx) => {
      for (const { table, ownerColumn } of USER_SCOPED_TABLES) {
        await tx.runAsync(`DELETE FROM ${table} WHERE ${ownerColumn} = ?`, [ownerUserId]);
      }
    });
  }
}
