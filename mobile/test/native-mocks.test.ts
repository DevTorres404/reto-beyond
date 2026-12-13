import NetInfo from '@react-native-community/netinfo';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';

describe('deterministic native mocks', () => {
  it('resets secure values between tests', async () => {
    expect(await SecureStore.getItemAsync('session')).toBeNull();
    await SecureStore.setItemAsync('session', 'token');
    expect(await SecureStore.getItemAsync('session')).toBe('token');
  });

  it('defaults to offline and exposes a database stub', async () => {
    expect((await NetInfo.fetch()).isConnected).toBe(false);
    expect(await SQLite.openDatabaseAsync('test.db')).toBeDefined();
  });
});
