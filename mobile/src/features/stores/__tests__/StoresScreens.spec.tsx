import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ConnectivityBanner } from '../../../components/ConnectivityBanner';
import type { OrderRecord, StoreRecord } from '../../../repositories/types';
import type { StoreDetailView } from '../../../use-cases/stores/GetStoreDetailUseCase';
import { StoreDetailScreen } from '../StoreDetailScreen';
import { StoresScreen } from '../StoresScreen';

const MOCK_STORES: StoreRecord[] = [
  {
    id: 'store-1',
    ownerUserId: 'user-driver-1',
    code: 'ST-001',
    name: 'Tienda La Esquina',
    address: 'Av. Principal 101',
    reference: 'Frente al parque central',
    contactName: 'María López',
    contactPhone: '0991112222',
    zone: 'Norte',
    status: 'ACTIVO',
    updatedAt: '2026-12-13T08:00:00.000Z'
  },
  {
    id: 'store-2',
    ownerUserId: 'user-driver-1',
    code: 'ST-002',
    name: 'Minimarket El Sol',
    address: 'Calle 10 y Robles',
    reference: null,
    contactName: 'Pedro Ruiz',
    contactPhone: '0983334444',
    zone: 'Sur',
    status: 'ACTIVO',
    updatedAt: '2026-12-13T08:00:00.000Z'
  }
];

const MOCK_STORE_ORDERS: OrderRecord[] = [
  {
    id: 'order-1',
    ownerUserId: 'user-driver-1',
    orderNumber: 'ORD-1001',
    storeId: 'store-1',
    storeName: 'Tienda La Esquina',
    scheduledDate: '2026-12-13',
    status: 'PENDIENTE',
    totalAmount: 145.5,
    notes: 'Entregar antes de mediodía',
    syncOrigin: 'SERVER_CONFIRMED',
    updatedAt: '2026-12-13T08:00:00.000Z'
  }
];

describe('StoresScreen and StoreDetailScreen offline rendering (13.4 / P05)', () => {
  it('filters stores locally via search input and navigates to selected store while OFFLINE', async () => {
    const searchStores = jest.fn(async (_userId: string, query: string) => {
      const normalized = query.trim().toLowerCase();
      if (!normalized) {
        return MOCK_STORES;
      }
      return MOCK_STORES.filter(
        (store) =>
          store.name.toLowerCase().includes(normalized) ||
          store.code.toLowerCase().includes(normalized) ||
          store.zone.toLowerCase().includes(normalized)
      );
    });
    const onSelectStore = jest.fn();

    await render(
      <>
        <ConnectivityBanner state="OFFLINE" />
        <StoresScreen
          userId="user-driver-1"
          searchStores={searchStores}
          onSelectStore={onSelectStore}
        />
      </>
    );

    expect(screen.getByText('Offline')).toBeTruthy();
    expect(await screen.findByText('Tienda La Esquina')).toBeTruthy();
    expect(screen.getByText('Minimarket El Sol')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('stores-search-input'), 'Sur');

    await waitFor(() => {
      expect(searchStores).toHaveBeenCalledWith('user-driver-1', 'Sur');
      expect(screen.queryByText('Tienda La Esquina')).toBeNull();
      expect(screen.getByText('Minimarket El Sol')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('store-card-store-2'));
    expect(onSelectStore).toHaveBeenCalledWith('store-2');
  });

  it('renders StoreDetailScreen address, contact, phone, zone, and associated orders while OFFLINE', async () => {
    const detail: StoreDetailView = {
      store: MOCK_STORES[0],
      orders: MOCK_STORE_ORDERS
    };
    const loadStoreDetail = jest.fn().mockResolvedValue(detail);
    const onOpenOrder = jest.fn();

    await render(
      <>
        <ConnectivityBanner state="OFFLINE" />
        <StoreDetailScreen
          userId="user-driver-1"
          storeId="store-1"
          loadStoreDetail={loadStoreDetail}
          onOpenOrder={onOpenOrder}
        />
      </>
    );

    expect(screen.getByText('Offline')).toBeTruthy();
    expect(await screen.findByText('Tienda La Esquina')).toBeTruthy();
    expect(screen.getByText('Av. Principal 101')).toBeTruthy();
    expect(screen.getByText('Frente al parque central')).toBeTruthy();
    expect(screen.getByText('María López')).toBeTruthy();
    expect(screen.getByText('0991112222')).toBeTruthy();
    expect(screen.getByText(/Norte/)).toBeTruthy();
    expect(screen.getByText('ORD-1001')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('store-order-order-1'));
    expect(onOpenOrder).toHaveBeenCalledWith('order-1');
  });
});
