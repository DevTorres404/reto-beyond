import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import {
  ACCESS_TOKEN_KEY,
  SESSION_META_KEY,
  SessionVault,
  type SessionMeta
} from '../SessionVault';

describe('SessionVault', () => {
  const sampleMeta: SessionMeta = {
    userId: 'user-carlos-001',
    role: 'REPARTIDOR',
    expiresAt: '2026-04-10T18:00:00.000Z',
    initialSyncCompleted: false
  };

  it('saves and reads access token and session metadata via expo-secure-store', async () => {
    const vault = new SessionVault();

    await vault.saveSession('jwt.secret.token', sampleMeta);

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(ACCESS_TOKEN_KEY, 'jwt.secret.token');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      SESSION_META_KEY,
      JSON.stringify(sampleMeta)
    );
    expect(ACCESS_TOKEN_KEY).toBe('rutastock.access_token');
    expect(SESSION_META_KEY).toBe('rutastock.session_meta');

    await expect(vault.getAccessToken()).resolves.toBe('jwt.secret.token');
    await expect(vault.getSessionMeta()).resolves.toEqual(sampleMeta);
  });

  it('returns null when no session has been stored', async () => {
    const vault = new SessionVault();

    await expect(vault.getAccessToken()).resolves.toBeNull();
    await expect(vault.getSessionMeta()).resolves.toBeNull();
  });

  it('marks initialSyncCompleted as true in stored session metadata', async () => {
    const vault = new SessionVault();

    await vault.saveSession('jwt.secret.token', sampleMeta);
    const updated = await vault.markInitialSyncCompleted();

    expect(updated).toEqual({
      ...sampleMeta,
      initialSyncCompleted: true
    });
    await expect(vault.getSessionMeta()).resolves.toEqual({
      ...sampleMeta,
      initialSyncCompleted: true
    });
  });

  it('throws when markInitialSyncCompleted is called without an active session', async () => {
    const vault = new SessionVault();

    await expect(vault.markInitialSyncCompleted()).rejects.toThrow(
      'Cannot mark initial sync completed without an active session'
    );
  });

  it('clears both access token and session metadata from SecureStore', async () => {
    const vault = new SessionVault();

    await vault.saveSession('jwt.secret.token', sampleMeta);
    await vault.clear();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(ACCESS_TOKEN_KEY);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_META_KEY);
    await expect(vault.getAccessToken()).resolves.toBeNull();
    await expect(vault.getSessionMeta()).resolves.toBeNull();
  });

  it('returns null when stored session metadata is corrupted JSON or missing required fields', async () => {
    const vault = new SessionVault();

    await SecureStore.setItemAsync(SESSION_META_KEY, '{invalid-json');
    await expect(vault.getSessionMeta()).resolves.toBeNull();

    await SecureStore.setItemAsync(SESSION_META_KEY, JSON.stringify({ userId: 123 }));
    await expect(vault.getSessionMeta()).resolves.toBeNull();
  });

  it('never writes tokens to SQLite or embeds tokens inside session metadata', async () => {
    const vault = new SessionVault();

    await vault.saveSession('jwt.super.secret', sampleMeta);

    expect(SQLite.openDatabaseAsync).not.toHaveBeenCalled();
    const storedMetaRaw = await SecureStore.getItemAsync(SESSION_META_KEY);
    expect(storedMetaRaw).not.toContain('jwt.super.secret');
  });
});
