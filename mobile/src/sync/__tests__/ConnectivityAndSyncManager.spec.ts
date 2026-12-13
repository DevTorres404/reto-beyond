import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import type { NetInfoState } from '@react-native-community/netinfo';
import {
  ConnectivityAndSyncManager,
  ConnectivitySnapshot
} from '../ConnectivityAndSyncManager';
import { HealthProbe } from '../HealthProbe';
import { useConnectivityState } from '../useConnectivityState';
import { BackendUnavailableError, HttpClient } from '../../services/http/HttpClient';

function makeNetInfoState(isConnected: boolean, isInternetReachable: boolean | null = isConnected): NetInfoState {
  return {
    type: isConnected ? 'wifi' : 'none',
    isConnected,
    isInternetReachable,
    details: null
  } as unknown as NetInfoState;
}

describe('HealthProbe', () => {
  it('returns available=true only when /api/health returns HTTP 200 with database === "up"', async () => {
    const httpClient = {
      get: jest.fn(async () => ({
        status: 'ok' as const,
        database: 'up' as const,
        serverTime: '2026-04-01T10:00:00.000Z',
        version: '1.0.0'
      }))
    } as unknown as HttpClient;

    const probe = new HealthProbe(httpClient);
    const result = await probe.check();

    expect(result.available).toBe(true);
    expect(result.serverTime).toBe('2026-04-01T10:00:00.000Z');
    expect(httpClient.get).toHaveBeenCalledWith('/api/health', {
      timeoutMs: 5000,
      authenticated: false,
      isHealthCheck: true
    });
  });

  it('returns available=false when database is down or request fails', async () => {
    const degradedClient = {
      get: jest.fn(async () => ({
        status: 'degraded' as const,
        database: 'down' as const,
        serverTime: '2026-04-01T10:00:00.000Z',
        version: '1.0.0'
      }))
    } as unknown as HttpClient;

    const degradedProbe = new HealthProbe(degradedClient);
    expect((await degradedProbe.check()).available).toBe(false);

    const failingClient = {
      get: jest.fn(async () => {
        throw new BackendUnavailableError('Service unavailable', 503);
      })
    } as unknown as HttpClient;

    const failingProbe = new HealthProbe(failingClient);
    expect((await failingProbe.check()).available).toBe(false);
  });
});

describe('ConnectivityAndSyncManager', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('differentiates airplane mode (OFFLINE, P03) from active internet with backend down (BACKEND_UNAVAILABLE, P09)', async () => {
    let currentNet = makeNetInfoState(false, false);
    const netInfo = {
      fetch: jest.fn(async () => currentNet),
      addEventListener: jest.fn(() => jest.fn())
    };
    const healthProbe = {
      check: jest.fn(async () => ({ available: false, error: new BackendUnavailableError('Connection refused') }))
    };

    const manager = new ConnectivityAndSyncManager({
      healthProbe,
      netInfo
    });

    // P03: No network -> OFFLINE (does not even need to hit backend)
    const offlineSnap = await manager.probeAndTransition();
    expect(offlineSnap.state).toBe('OFFLINE');
    expect(offlineSnap.hasNetwork).toBe(false);
    expect(offlineSnap.isBackendAvailable).toBe(false);
    expect(healthProbe.check).not.toHaveBeenCalled();

    // P09: Internet active, backend down -> BACKEND_UNAVAILABLE
    currentNet = makeNetInfoState(true, true);
    const backendDownSnap = await manager.probeAndTransition();
    expect(backendDownSnap.state).toBe('BACKEND_UNAVAILABLE');
    expect(backendDownSnap.hasNetwork).toBe(true);
    expect(backendDownSnap.isBackendAvailable).toBe(false);
    expect(healthProbe.check).toHaveBeenCalledTimes(1);
  });

  it('transitions through SYNCING -> ONLINE on success and SYNCING -> SYNC_ERROR on failure preserving lastSyncAt', async () => {
    const netInfo = {
      fetch: jest.fn(async () => makeNetInfoState(true, true)),
      addEventListener: jest.fn(() => jest.fn())
    };
    const healthProbe = {
      check: jest.fn(async () => ({ available: true, serverTime: '2026-04-01T10:00:00.000Z' }))
    };

    const manager = new ConnectivityAndSyncManager({
      healthProbe,
      netInfo,
      now: () => '2026-04-01T10:05:00.000Z'
    });

    const observedStates: string[] = [];
    manager.subscribe((snap) => observedStates.push(snap.state));

    await manager.runWithSyncState(async () => {
      expect(manager.getState()).toBe('SYNCING');
      return 'synced';
    });

    expect(manager.getState()).toBe('ONLINE');
    expect(manager.getSnapshot().lastSyncAt).toBe('2026-04-01T10:05:00.000Z');
    expect(observedStates).toEqual(['SYNCING', 'ONLINE']);

    await expect(
      manager.runWithSyncState(async () => {
        throw new Error('Schema mismatch');
      })
    ).rejects.toThrow('Schema mismatch');

    expect(manager.getState()).toBe('SYNC_ERROR');
    expect(manager.getSnapshot().lastSyncAt).toBe('2026-04-01T10:05:00.000Z');
    expect(manager.getSnapshot().lastError).toBe('Schema mismatch');
  });

  it('debounces NetInfo reconnection and transitions OFFLINE/BACKEND_UNAVAILABLE -> SYNCING -> ONLINE (P07, P10)', async () => {
    jest.useFakeTimers();

    const listenerRef: { current: ((state: NetInfoState) => void) | null } = { current: null };
    const netInfo = {
      fetch: jest.fn(async () => makeNetInfoState(false, false)),
      addEventListener: jest.fn((cb: (state: NetInfoState) => void) => {
        listenerRef.current = cb;
        return jest.fn();
      })
    };

    const healthProbe = {
      check: jest.fn(async () => ({ available: true, serverTime: '2026-04-01T11:00:00.000Z' }))
    };

    const onReconnectSync = jest.fn(async () => undefined);
    const manager = new ConnectivityAndSyncManager({
      healthProbe,
      netInfo,
      onReconnectSync,
      reconnectDebounceMs: 300,
      now: () => '2026-04-01T11:00:01.000Z'
    });

    await manager.start();
    expect(manager.getState()).toBe('OFFLINE');

    const transitions: string[] = [];
    manager.subscribe((snap) => transitions.push(snap.state));

    // Simulate rapid network flaps before settling online
    listenerRef.current?.(makeNetInfoState(true, true));
    await jest.advanceTimersByTimeAsync(150);
    listenerRef.current?.(makeNetInfoState(true, true));
    await jest.advanceTimersByTimeAsync(299);
    expect(healthProbe.check).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);
    expect(healthProbe.check).toHaveBeenCalledTimes(1);
    expect(onReconnectSync).toHaveBeenCalledTimes(1);
    expect(transitions).toEqual(['SYNCING', 'ONLINE']);
    expect(manager.getSnapshot().lastSyncAt).toBe('2026-04-01T11:00:01.000Z');

    // P10: Backend goes down then recovers -> BACKEND_UNAVAILABLE -> SYNCING -> ONLINE
    manager.markBackendUnavailable('HTTP 503');
    expect(manager.getState()).toBe('BACKEND_UNAVAILABLE');

    transitions.length = 0;
    await manager.probeAndTransition(makeNetInfoState(true, true));
    expect(onReconnectSync).toHaveBeenCalledTimes(2);
    expect(transitions).toEqual(['SYNCING', 'ONLINE']);

    manager.stop();
  });

  it('exposes reactive updates through useConnectivityState hook', async () => {
    const netInfo = {
      fetch: jest.fn(async () => makeNetInfoState(false, false)),
      addEventListener: jest.fn(() => jest.fn())
    };
    const healthProbe = {
      check: jest.fn(async () => ({ available: true }))
    };
    const manager = new ConnectivityAndSyncManager({ healthProbe, netInfo });

    const latestRef: { current: ConnectivitySnapshot | null } = { current: null };
    function ProbeComponent() {
      const snapshot = useConnectivityState(manager);
      latestRef.current = snapshot;
      return React.createElement(Text, { testID: 'state' }, snapshot.state);
    }

    await render(React.createElement(ProbeComponent));
    expect(screen.getByTestId('state').props.children).toBe('OFFLINE');

    await act(async () => {
      await manager.probeAndTransition(makeNetInfoState(true, true));
    });

    expect(screen.getByTestId('state').props.children).toBe('ONLINE');
    expect(latestRef.current?.hasNetwork).toBe(true);
    expect(latestRef.current?.isBackendAvailable).toBe(true);
  });
});
