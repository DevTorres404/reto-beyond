import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ConnectivityBanner } from '../../../components/ConnectivityBanner';
import type { OperationalSummaryView } from '../../../use-cases/dashboard/GetOperationalSummaryUseCase';
import type { RouteWithStops } from '../../../repositories/types';
import { HomeScreen } from '../HomeScreen';
import { RouteScreen } from '../../route/RouteScreen';

const MOCK_SUMMARY: OperationalSummaryView = {
  profile: {
    userId: 'user-driver-1',
    email: 'carlos.mendoza@rutastock.local',
    fullName: 'Carlos Mendoza',
    phone: '+593 99 123 4567',
    role: 'REPARTIDOR',
    updatedAt: '2026-12-13T08:00:00.000Z'
  },
  summary: {
    totalOrders: 6,
    pendingCount: 3,
    deliveredCount: 1,
    notDeliveredCount: 1,
    incidentCount: 1
  },
  activeRoute: {
    id: 'route-1',
    code: 'RT-NORTE-01',
    name: 'Ruta Norte Mañana',
    routeDate: '2026-12-13',
    status: 'EN_PROGRESO',
    totalStops: 3,
    visitedStops: 1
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

describe('HomeScreen and RouteScreen offline rendering (13.3 / P05)', () => {
  it('renders HomeScreen driver profile, status counts, active route progress, and quick nav while OFFLINE', async () => {
    const loadSummary = jest.fn().mockResolvedValue(MOCK_SUMMARY);
    const onNavigate = jest.fn();

    await render(
      <>
        <ConnectivityBanner state="OFFLINE" />
        <HomeScreen
          userId="user-driver-1"
          loadSummary={loadSummary}
          onNavigate={onNavigate}
        />
      </>
    );

    expect(screen.getByText('Offline')).toBeTruthy();
    expect(await screen.findByText('Carlos Mendoza')).toBeTruthy();
    expect(screen.getByText('carlos.mendoza@rutastock.local')).toBeTruthy();
    expect(screen.getByTestId('summary-count-PENDIENTE').props.children).toBe(3);
    expect(screen.getByTestId('summary-count-ENTREGADO').props.children).toBe(1);
    expect(screen.getByTestId('summary-count-NO_ENTREGADO').props.children).toBe(1);
    expect(screen.getByTestId('summary-count-INCIDENCIA').props.children).toBe(1);
    expect(screen.getByText('Ruta Norte Mañana')).toBeTruthy();
    expect(screen.getByText('1 / 3 paradas')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('quick-nav-route'));
    expect(onNavigate).toHaveBeenCalledWith('route');
  });

  it('renders RouteScreen ordered stops with visit statuses and links to store and order while OFFLINE', async () => {
    const loadCurrentRoute = jest.fn().mockResolvedValue(MOCK_ROUTE);
    const onOpenStore = jest.fn();
    const onOpenOrder = jest.fn();

    await render(
      <>
        <ConnectivityBanner state="OFFLINE" />
        <RouteScreen
          userId="user-driver-1"
          loadCurrentRoute={loadCurrentRoute}
          onOpenStore={onOpenStore}
          onOpenOrder={onOpenOrder}
        />
      </>
    );

    expect(screen.getByText('Offline')).toBeTruthy();
    expect(await screen.findByText('Ruta Norte Mañana')).toBeTruthy();

    const stopCards = screen.getAllByTestId(/^route-stop-order-\d+$/);
    expect(stopCards).toHaveLength(2);
    expect(stopCards[0].props.testID).toBe('route-stop-order-1');
    expect(stopCards[1].props.testID).toBe('route-stop-order-2');

    expect(screen.getByText('Tienda La Esquina')).toBeTruthy();
    expect(screen.getByText('Minimarket El Sol')).toBeTruthy();
    expect(screen.getByText('VISITADA')).toBeTruthy();
    expect(screen.getByText('PENDIENTE')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('route-stop-store-store-2'));
    expect(onOpenStore).toHaveBeenCalledWith('store-2');

    await fireEvent.press(screen.getByTestId('route-stop-order-link-order-2'));
    expect(onOpenOrder).toHaveBeenCalledWith('order-2');
  });
});
