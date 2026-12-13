import * as SecureStore from 'expo-secure-store';

export const ACCESS_TOKEN_KEY = 'rutastock.access_token';
export const SESSION_META_KEY = 'rutastock.session_meta';

export type UserRole = 'REPARTIDOR' | 'ADMINISTRADOR';

export interface SessionMeta {
  userId: string;
  role: UserRole;
  expiresAt: string;
  initialSyncCompleted: boolean;
}

function isValidSessionMeta(value: unknown): value is SessionMeta {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  const validRole = candidate.role === 'REPARTIDOR' || candidate.role === 'ADMINISTRADOR';

  return (
    typeof candidate.userId === 'string' &&
    candidate.userId.length > 0 &&
    validRole &&
    typeof candidate.expiresAt === 'string' &&
    candidate.expiresAt.length > 0 &&
    typeof candidate.initialSyncCompleted === 'boolean'
  );
}

/**
 * Encrypted session storage backed exclusively by expo-secure-store.
 * Tokens are never persisted in SQLite or plaintext storage (RNF07).
 */
export class SessionVault {
  async saveSession(accessToken: string, meta: SessionMeta): Promise<void> {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
    await SecureStore.setItemAsync(SESSION_META_KEY, JSON.stringify(meta));
  }

  async getAccessToken(): Promise<string | null> {
    return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
  }

  async getSessionMeta(): Promise<SessionMeta | null> {
    const raw = await SecureStore.getItemAsync(SESSION_META_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      return isValidSessionMeta(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  async markInitialSyncCompleted(): Promise<SessionMeta> {
    const current = await this.getSessionMeta();
    if (!current) {
      throw new Error('Cannot mark initial sync completed without an active session');
    }

    const updated: SessionMeta = {
      ...current,
      initialSyncCompleted: true
    };
    await SecureStore.setItemAsync(SESSION_META_KEY, JSON.stringify(updated));
    return updated;
  }

  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
    await SecureStore.deleteItemAsync(SESSION_META_KEY);
  }
}
