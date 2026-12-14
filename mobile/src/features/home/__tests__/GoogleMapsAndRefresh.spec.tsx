import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { buildGoogleMapsUrl } from '../../../components/googleMapsLink';
import type { RouteWithStops } from '../../../repositories/types';
import type { OperationalSummaryView } from '../../../use-cases/dashboard/GetOperationalSummaryUseCase';
import type { StoreDetailView } from '../../../use-cases/stores/GetStoreDetailUseCase';
import { HomeScreen } from '../HomeScreen';
import { RouteScreen } from '../../route/RouteScreen';
import { StoreDetailScreen } from '../../stores/StoreDetailScreen';

const MOCK_SUMMARY_WITH_NEXT_STOP: OperationalSummaryView = {
  profile: {
    userId: 'user-driver-1',
    email: 'carlos.mendoza@rutastock.local',
    fullName: 'Carlos Mendoza',
    phone: '+593 99 200 0011',
    role: 'REPARTIDOR',
    updatedAt: '2026-12-14T08:00:00.000Z'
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
    code: 'RUTA-NORTE-01',
    name: 'Ruta Santa Elena — La Libertad',
    routeDate: '2026-12-14',
    status: 'EN_PROGRESO',
    totalStops: 2,
    visitedStops: 1,
    nextStop: {
      id: 'stop-2',
      stopOrder: 2,
      storeId: 'store-2',
      storeName: 'Mantekilla Markett',
      storeAddress: 'Calle Guayaquil, Santa Elena, Ecuador',
      orderId: 'order-2',
      orderNumber: 'ORD-2026-1002'
    }
  }
};

const MOCK_ROUTE: RouteWithStops = {
  id: 'route-1',
  ownerUserId: 'user-driver-1',
  code: 'RUTA-NORTE-01',
  name: 'Ruta Santa Elena — La Libertad',
  routeDate: '2026-12-14',
  status: 'EN_PROGRESO',
  updatedAt: '2026-12-14T08:00:00.000Z',
  stops: [
    {
      id: 'stop-1',
      ownerUserId: 'user-driver-1',
      routeId: 'route-1',
      storeId: 'store-1',
      storeName: 'Despensa Su Economía',
      storeAddress: 'Av. Francisco Pizarro y 10 de Agosto, Santa Elena, Ecuador',
      orderId: 'order-1',
      orderNumber: 'ORD-2026-1001',
      orderStatus: 'ENTREGADO',
      stopOrder: 1,
      visitStatus: 'VISITADA',
      visitNotes: null,
      visitedAt: '2026-12-14T09:15:00.000Z',
      updatedAt: '2026-12-14T09:15:00.000Z'
    },
    {
      id: 'stop-2',
      ownerUserId: 'user-driver-1',
      routeId: 'route-1',
      storeId: 'store-2',
      storeName: 'Mantekilla Markett',
      storeAddress: 'Calle Guayaquil, Santa Elena, Ecuador',
      orderId: 'order-2',
      orderNumber: 'ORD-2026-1002',
      orderStatus: 'PENDIENTE',
      stopOrder: 2,
      visitStatus: 'PENDIENTE',
      visitNotes: null,
      visitedAt: null,
      updatedAt: '2026-12-14T08:00:00.000Z'
    }
  ]
};

const MOCK_STORE_DETAIL: StoreDetailView = {
  store: {
    id: 'store-1',
    ownerUserId: 'user-driver-1',
    code: 'TIENDA-N01',
    name: 'Despensa Su Economía',
    address: 'Av. Francisco Pizarro y 10 de Agosto, Santa Elena, Ecuador',
    reference: 'Esquina comercial centro de Santa Elena',
    contactName: 'Marta Rojas',
    contactPhone: '+593 98 410 1001',
    zone: 'Santa Elena Centro',
    status: 'ACTIVO',
    updatedAt: '2026-12-14T08:00:00.000Z'
  },
  orders: []
};

describe('Google Maps links and focus/sync auto-refresh across Home, Route, and StoreDetail', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('opens Google Maps from HomeScreen Próxima parada card and reloads on lastSyncAt and focusVersion changes', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const loadSummary = jest.fn().mockResolvedValue(MOCK_SUMMARY_WITH_NEXT_STOP);
    const onNavigate = jest.fn();
    const onOpenOrder = jest.fn();

    const { rerender } = await render(
      <HomeScreen
        userId="user-driver-1"
        loadSummary={loadSummary}
        onNavigate={onNavigate}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-14T08:00:00.000Z"
        focusVersion={0}
      />
    );

    expect(await screen.findByTestId('home-next-stop-card')).toBeTruthy();
    expect(screen.getByText('Mantekilla Markett')).toBeTruthy();
    expect(loadSummary).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('home-open-maps-next-stop'));
    expect(openUrlSpy).toHaveBeenCalledWith(
      buildGoogleMapsUrl('Mantekilla Markett', 'Calle Guayaquil, Santa Elena, Ecuador')
    );

    await fireEvent.press(screen.getByTestId('home-next-stop-order-button'));
    expect(onOpenOrder).toHaveBeenCalledWith('order-2');

    await rerender(
      <HomeScreen
        userId="user-driver-1"
        loadSummary={loadSummary}
        onNavigate={onNavigate}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-14T08:05:00.000Z"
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
        lastSyncAt="2026-12-14T08:05:00.000Z"
        focusVersion={1}
      />
    );

    await waitFor(() => {
      expect(loadSummary).toHaveBeenCalledTimes(3);
    });
  });

  it('renders RouteScreen header, offline note, next stop, and Google Maps links per stop, and reloads on sync', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const loadCurrentRoute = jest.fn().mockResolvedValue(MOCK_ROUTE);
    const onOpenStore = jest.fn();
    const onOpenOrder = jest.fn();

    const { rerender } = await render(
      <RouteScreen
        userId="user-driver-1"
        loadCurrentRoute={loadCurrentRoute}
        onOpenStore={onOpenStore}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-14T08:00:00.000Z"
        connectivityState="OFFLINE"
      />
    );

    expect(await screen.findByText('Ruta Santa Elena — La Libertad')).toBeTruthy();
    expect(screen.getByText('1 / 2 visitadas')).toBeTruthy();
    expect(screen.getByTestId('route-offline-maps-note')).toBeTruthy();
    expect(screen.getByTestId('route-next-stop-card')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('route-next-stop-open-maps'));
    expect(openUrlSpy).toHaveBeenCalledWith(
      buildGoogleMapsUrl('Mantekilla Markett', 'Calle Guayaquil, Santa Elena, Ecuador')
    );

    await fireEvent.press(screen.getByTestId('open-maps-stop-1'));
    expect(openUrlSpy).toHaveBeenCalledWith(
      buildGoogleMapsUrl(
        'Despensa Su Economía',
        'Av. Francisco Pizarro y 10 de Agosto, Santa Elena, Ecuador'
      )
    );

    await rerender(
      <RouteScreen
        userId="user-driver-1"
        loadCurrentRoute={loadCurrentRoute}
        onOpenStore={onOpenStore}
        onOpenOrder={onOpenOrder}
        lastSyncAt="2026-12-14T09:00:00.000Z"
        connectivityState="ONLINE"
      />
    );

    await waitFor(() => {
      expect(loadCurrentRoute).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByTestId('route-offline-maps-note')).toBeNull();
  });

  it('opens Google Maps from StoreDetailScreen location card', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const loadStoreDetail = jest.fn().mockResolvedValue(MOCK_STORE_DETAIL);
    const onOpenOrder = jest.fn();

    await render(
      <StoreDetailScreen
        userId="user-driver-1"
        storeId="store-1"
        loadStoreDetail={loadStoreDetail}
        onOpenOrder={onOpenOrder}
      />
    );

    const openMapsBtn = await screen.findByTestId('store-detail-open-maps');
    await fireEvent.press(openMapsBtn);

    expect(openUrlSpy).toHaveBeenCalledTimes(1);
    expect(openUrlSpy).toHaveBeenCalledWith(
      buildGoogleMapsUrl(
        'Despensa Su Economía',
        'Av. Francisco Pizarro y 10 de Agosto, Santa Elena, Ecuador'
      )
    );
  });
});
