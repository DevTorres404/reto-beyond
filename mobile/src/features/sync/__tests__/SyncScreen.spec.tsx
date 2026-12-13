import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ConnectivitySnapshot } from '../../../sync/ConnectivityAndSyncManager';
import type { FullSyncResult } from '../../../sync/FullSyncService';
import { SyncScreen } from '../SyncScreen';

describe('SyncScreen manual sync and secure logout (13.8 / RF08-RF10, RF12)', () => {
  it('displays separate network vs backend status, last_sync_at, lastError, triggers manual sync, and invokes secure logout', async () => {
    const connectivity: ConnectivitySnapshot = {
      state: 'BACKEND_UNAVAILABLE',
      hasNetwork: true,
      isBackendAvailable: false,
      lastSyncAt: '2026-12-13T09:30:00.000Z',
      lastError: 'Health endpoint returned HTTP 503'
    };

    const syncResult: FullSyncResult = {
      syncedAt: '2026-12-13T10:15:00.000Z',
      storesCount: 4,
      productsCount: 12,
      ordersCount: 6,
      stopsCount: 4
    };

    const onManualSync = jest.fn().mockResolvedValue(syncResult);
    const onLogout = jest.fn().mockResolvedValue(undefined);

    await render(
      <SyncScreen
        userId="user-driver-1"
        connectivity={connectivity}
        lastSyncAt="2026-12-13T09:30:00.000Z"
        onManualSync={onManualSync}
        onLogout={onLogout}
      />
    );

    expect(screen.getByText('Sincronización y configuración')).toBeTruthy();
    expect(screen.getByTestId('sync-network-status')).toHaveTextContent('Conectada');
    expect(screen.getByTestId('sync-backend-status')).toHaveTextContent('No disponible');
    expect(screen.getByText(/Health endpoint returned HTTP 503/)).toBeTruthy();
    expect(screen.getByTestId('last-sync-badge')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('manual-sync-button'));

    await waitFor(() => {
      expect(onManualSync).toHaveBeenCalledWith('user-driver-1');
      expect(screen.getByTestId('sync-feedback-message')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('secure-logout-button'));

    await waitFor(() => {
      expect(onLogout).toHaveBeenCalledTimes(1);
    });
  });

  it('shows error feedback without crashing when manual sync fails', async () => {
    const connectivity: ConnectivitySnapshot = {
      state: 'OFFLINE',
      hasNetwork: false,
      isBackendAvailable: false,
      lastSyncAt: '2026-12-13T09:30:00.000Z',
      lastError: null
    };

    const onManualSync = jest.fn().mockRejectedValue(new Error('No network connection'));
    const onLogout = jest.fn().mockResolvedValue(undefined);

    await render(
      <SyncScreen
        userId="user-driver-1"
        connectivity={connectivity}
        lastSyncAt="2026-12-13T09:30:00.000Z"
        onManualSync={onManualSync}
        onLogout={onLogout}
      />
    );

    expect(screen.getByTestId('sync-network-status')).toHaveTextContent('Sin conexión');
    expect(screen.getByTestId('sync-backend-status')).toHaveTextContent('No disponible');

    await fireEvent.press(screen.getByTestId('manual-sync-button'));

    await waitFor(() => {
      expect(onManualSync).toHaveBeenCalledWith('user-driver-1');
      expect(screen.getByTestId('sync-error-message')).toHaveTextContent(/No network connection/i);
    });
  });
});
