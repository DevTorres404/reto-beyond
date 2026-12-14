import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { RouteWithStops } from '../../../repositories/types';
import type { OperationalSummaryView } from '../../../use-cases/dashboard/GetOperationalSummaryUseCase';
import { HomeScreen } from '../HomeScreen';
import { RouteScreen } from '../../route/RouteScreen';

const MOCK_SUMMARY_WITH_NEXT_STOP: OperationalSummaryView = {
  profile: {
    userId: 'user-driver-1',
    email: 'carlos.mendoza@rutastock.local',
    fullName: 'Carlos Mendoza',
    phone: '+593 99 123 4567',
    role: 'REPARTIDOR',
    updatedAt: '2026-12-13T08:00:00.000Z'
  },
  summary: {
    totalOrders: 4,
    pendingCount: 2,
    deliveredCount: 2,
    notDeliveredCount: 0,
    incidentCount: 0
  },
  activeRoute: {
    id: 'route-1',
    code: 'RT-NORTE-01',
    name: 'Ruta Norte Mañana',
    routeDate: '2026-12-13',
    status: 'EN_PROGRESO',
    totalStops: 2,
    visitedStops: 1,
    nextStop: {
      id: 'stop-2',
      stopOrder: 2,
      storeId: 'store-2',
      storeName: 'Minimarket El Sol',
      storeAddress: 'Calle 10 y Robles',
      orderId: 'order-2',
      orderNumber: 'ORD-1002'
    }
  }
};

const MOCK_ROUTE: RouteWithStops = {
  id: 'route-1',
  ownerUserId: 'user-driver-1',
  code: 'RT-NORTE-01',
  name: 'Ruta Norte Mañana',
  routeDate: '2026-12-13',
  status: 'EN_PROGRESO',
  updatedAt: '2026-12-13T08:00:00.000Z',
  stops: [
    {
      id: 'stop-1',
      ownerUserId: 'user-driver-1',
      routeId: 'route-1',
      storeId: 'store-1',
      storeName: 'Tienda La Esquina',
      storeAddress: 'Av. Principal 101',
      orderId: 'order-1',
      orderNumber: 'ORD-1001',
      orderStatus: 'ENTREGADO',
      stopOrder: 1,
      visitStatus: 'VISITADA',
      visitNotes: null,
      visitedAt: '2026-12-13T09:15:00.000Z',
      updatedAt: '2026-12-13T09:15:00.000Z'
    },
    {
      id: 'stop-2',
      ownerUserId: 'user-driver-1',
      routeId: 'route-1',
      storeId: 'store-2',
      storeName: 'Minimarket El Sol',
      storeAddress: 'Calle 10 y Robles',
      orderId: 'order-2',
      orderNumber: 'ORD-1002',
      orderStatus: 'PENDIENTE',
      stopOrder: 2,
      visitStatus: 'PENDIENTE',
      visitNotes: null,
      visitedAt: null,
      updatedAt: '2026-12-13T08:00:00.000Z'
    }
  ]
};

describe('Focus & sync auto-refresh and Home/Route map integration (RF09, P07, P08)', () => {
  it('renders HomeScreen Próxima parada hero card, navigates to map/order, and reloads on lastSyncAt and focusVersion changes', async () => {
    const loadSummary = jest.fn().mockResolvedValue(MOCK_SUMMARY_WITH_NEXT_STOP);
    const onNavigate = jest.fn();
    const onOpenOrder = jest.fn();

    const { rerender } = await render(
      <HomeScreen
        userId="user-driver-1"
        loadSummary={loadSummary}
        onNavigate={onNavigate}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-13T08:00:00.000Z"
        focusVersion={0}
      />
    );

    expect(await screen.findByTestId('home-next-stop-card')).toBeTruthy();
    expect(screen.getByText('Minimarket El Sol')).toBeTruthy();
    expect(loadSummary).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('home-next-stop-map-button'));
    expect(onNavigate).toHaveBeenCalledWith('route');

    await fireEvent.press(screen.getByTestId('home-next-stop-order-button'));
    expect(onOpenOrder).toHaveBeenCalledWith('order-2');

    await rerender(
      <HomeScreen
        userId="user-driver-1"
        loadSummary={loadSummary}
        onNavigate={onNavigate}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-13T08:05:00.000Z"
        focusVersion={0}
      />
    );

    await waitFor(() => {
      expect(loadSummary).toHaveBeenCalledTimes(2);
    });

    await rerender(
      <HomeScreen
        userId="user-driver-1"
        loadSummary={loadSummary}
        onNavigate={onNavigate}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-13T08:05:00.000Z"
        focusVersion={1}
      />
    );

    await waitFor(() => {
      expect(loadSummary).toHaveBeenCalledTimes(3);
    });
  });

  it('toggles RouteScreen between Mapa and Lista views and reloads on sync', async () => {
    const loadCurrentRoute = jest.fn().mockResolvedValue(MOCK_ROUTE);
    const onOpenStore = jest.fn();
    const onOpenOrder = jest.fn();

    const { rerender } = await render(
      <RouteScreen
        userId="user-driver-1"
        loadCurrentRoute={loadCurrentRoute}
        onOpenStore={onOpenStore}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-13T08:00:00.000Z"
        isOffline
      />
    );

    expect(await screen.findByTestId('offline-route-map')).toBeTruthy();
    expect(screen.getByTestId('route-view-map')).toBeTruthy();
    expect(screen.getByTestId('route-view-list')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('route-view-list'));
    expect(screen.queryByTestId('offline-route-map')).toBeNull();
    expect(screen.getByTestId('route-stop-order-1')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('route-view-map'));
    expect(screen.getByTestId('offline-route-map')).toBeTruthy();

    await rerender(
      <RouteScreen
        userId="user-driver-1"
        loadCurrentRoute={loadCurrentRoute}
        onOpenStore={onOpenStore}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-13T09:00:00.000Z"
        isOffline={false}
      />
    );

    await waitFor(() => {
      expect(loadCurrentRoute).toHaveBeenCalledTimes(2);
    });
  });
});
