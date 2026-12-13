import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ConnectivityBanner } from '../ConnectivityBanner';
import { EmptyOrErrorState } from '../EmptyOrErrorState';
import { LastSyncBadge } from '../LastSyncBadge';

describe('Shared offline UI components (13.1)', () => {
  describe('ConnectivityBanner', () => {
    it('renders differentiated Online state message', async () => {
      await render(<ConnectivityBanner state="ONLINE" />);

      expect(screen.getByText('Online')).toBeTruthy();
      expect(screen.getByText(/Conectado/i)).toBeTruthy();
      expect(screen.queryByText('Reintentar')).toBeNull();
    });

    it('renders differentiated Offline state message', async () => {
      await render(<ConnectivityBanner state="OFFLINE" />);

      expect(screen.getByText('Offline')).toBeTruthy();
      expect(screen.getByText(/Sin conexión/i)).toBeTruthy();
    });

    it('renders differentiated Backend no disponible state message', async () => {
      await render(<ConnectivityBanner state="BACKEND_UNAVAILABLE" />);

      expect(screen.getByText('Backend no disponible')).toBeTruthy();
      expect(screen.getByText(/servidor no responde/i)).toBeTruthy();
    });

    it('renders non-blocking Sincronizando state message', async () => {
      await render(<ConnectivityBanner state="SYNCING" />);

      expect(screen.getByText('Sincronizando')).toBeTruthy();
      expect(screen.getByTestId('connectivity-syncing-indicator')).toBeTruthy();
    });

    it('renders Error de sincronización with Reintentar button invoking onRetry', async () => {
      const onRetry = jest.fn();
      await render(
        <ConnectivityBanner
          state="SYNC_ERROR"
          lastError="Fallo de red temporal"
          onRetry={onRetry}
        />
      );

      expect(screen.getByText('Error de sincronización')).toBeTruthy();
      expect(screen.getByText('Fallo de red temporal')).toBeTruthy();

      await fireEvent.press(screen.getByText('Reintentar'));
      expect(onRetry).toHaveBeenCalledTimes(1);
    });
  });

  describe('LastSyncBadge', () => {
    it('displays formatted last synchronization timestamp when available', async () => {
      await render(<LastSyncBadge lastSyncAt="2026-12-13T15:45:00.000Z" />);

      expect(screen.getByText(/Última actualización:/i)).toBeTruthy();
    });

    it('displays fallback message when no previous sync exists', async () => {
      await render(<LastSyncBadge lastSyncAt={null} />);

      expect(screen.getByText('Sin sincronización previa')).toBeTruthy();
    });
  });

  describe('EmptyOrErrorState', () => {
    it('renders empty state title and description without retry button when omitted', async () => {
      await render(
        <EmptyOrErrorState
          title="Sin tiendas disponibles"
          description="No se encontraron tiendas en la base local."
        />
      );

      expect(screen.getByText('Sin tiendas disponibles')).toBeTruthy();
      expect(screen.getByText('No se encontraron tiendas en la base local.')).toBeTruthy();
      expect(screen.queryByText('Reintentar')).toBeNull();
    });

    it('renders error state and triggers onRetry when pressed', async () => {
      const onRetry = jest.fn();
      await render(
        <EmptyOrErrorState
          variant="error"
          title="Error al cargar datos"
          description="Intenta nuevamente."
          onRetry={onRetry}
        />
      );

      expect(screen.getByText('Error al cargar datos')).toBeTruthy();
      await fireEvent.press(screen.getByText('Reintentar'));
      expect(onRetry).toHaveBeenCalledTimes(1);
    });
  });
});
