import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { RouteWithStops } from '../../repositories/types';
import { OfflineRouteMap } from '../OfflineRouteMap';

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
    },
    {
      id: 'stop-3',
      ownerUserId: 'user-driver-1',
      routeId: 'route-1',
      storeId: 'store-3',
      storeName: 'Despensa Central',
      storeAddress: 'Av. del Ejército 815',
      orderId: 'order-3',
      orderNumber: 'ORD-1003',
      orderStatus: 'INCIDENCIA',
      stopOrder: 3,
      visitStatus: 'OMITIDA',
      visitNotes: 'Local cerrado',
      visitedAt: null,
      updatedAt: '2026-12-13T10:00:00.000Z'
    }
  ]
};

describe('OfflineRouteMap (100% offline vector map)', () => {
  it('renders numbered pins for all stops, defaults bottom sheet to next PENDIENTE stop, and renders offline metadata', async () => {
    const onOpenStore = jest.fn();
    const onOpenOrder = jest.fn();

    await render(
      <OfflineRouteMap
        route={MOCK_ROUTE}
        onOpenStore={onOpenStore}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-13T14:30:00.000Z"
        isOffline
      />
    );

    expect(screen.getByTestId('offline-route-map')).toBeTruthy();
    expect(screen.getByTestId('map-courier-origin')).toBeTruthy();
    expect(screen.getByTestId('map-pin-stop-1')).toBeTruthy();
    expect(screen.getByTestId('map-pin-stop-2')).toBeTruthy();
    expect(screen.getByTestId('map-pin-stop-3')).toBeTruthy();

    expect(screen.getByText('Modo offline')).toBeTruthy();
    expect(screen.getByText('1 parada pendiente')).toBeTruthy();
    expect(screen.getByTestId('map-sheet-store-name')).toHaveTextContent('Minimarket El Sol');
    expect(screen.getByText('Calle 10 y Robles')).toBeTruthy();
    expect(screen.getByTestId('map-offline-note')).toHaveTextContent(
      /Mapa vectorial offline · Última sync:/i
    );
  });

  it('updates bottom sheet when tapping another stop pin and triggers store/order callbacks', async () => {
    const onOpenStore = jest.fn();
    const onOpenOrder = jest.fn();
    const onSelectStop = jest.fn();

    await render(
      <OfflineRouteMap
        route={MOCK_ROUTE}
        onSelectStop={onSelectStop}
        onOpenStore={onOpenStore}
        onOpenOrder={onOpenOrder}
      />
    );

    await fireEvent.press(screen.getByTestId('map-pin-stop-1'));

    expect(onSelectStop).toHaveBeenCalledWith(expect.objectContaining({ id: 'stop-1' }));
    expect(screen.getByTestId('map-sheet-store-name')).toHaveTextContent('Tienda La Esquina');
    expect(screen.getByText('Av. Principal 101')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('map-sheet-store-button'));
    expect(onOpenStore).toHaveBeenCalledWith('store-1');

    await fireEvent.press(screen.getByTestId('map-sheet-order-button'));
    expect(onOpenOrder).toHaveBeenCalledWith('order-1');

    await fireEvent.press(screen.getByTestId('map-pin-stop-3'));
    expect(screen.getByTestId('map-sheet-store-name')).toHaveTextContent('Despensa Central');
  });
});
