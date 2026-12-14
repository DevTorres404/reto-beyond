import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import type { OrderDetail, OrderRecord } from '../../../repositories/types';
import type { ConnectivitySnapshot } from '../../../sync/ConnectivityAndSyncManager';
import type { PendingOperation } from '../../../sync/PendingOperationQueue';
import { OrderDetailScreen } from '../../orders/OrderDetailScreen';
import { OrdersScreen } from '../../orders/OrdersScreen';
import { SyncScreen } from '../SyncScreen';

const MOCK_PENDING_OPS: PendingOperation[] = [
  {
    clientOperationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    ownerUserId: 'user-driver-1',
    operationType: 'CREATE_DELIVERY',
    entityId: 'order-local-pending',
    payloadJson: JSON.stringify({
      idempotencyKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      orderId: 'order-local-pending',
      result: 'ENTREGADO',
      recipientName: 'María López',
      recordedAt: '2026-12-13T09:00:00.000Z'
    }),
    status: 'PENDIENTE',
    retryCount: 0,
    lastError: null,
    createdAt: '2026-12-13T09:00:00.000Z',
    updatedAt: '2026-12-13T09:00:00.000Z'
  },
  {
    clientOperationId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    ownerUserId: 'user-driver-1',
    operationType: 'CREATE_DELIVERY',
    entityId: 'order-synced',
    payloadJson: JSON.stringify({
      idempotencyKey: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      orderId: 'order-synced',
      result: 'ENTREGADO',
      recipientName: 'Carlos Ruiz',
      recordedAt: '2026-12-13T08:30:00.000Z'
    }),
    status: 'SINCRONIZADA',
    retryCount: 0,
    lastError: null,
    createdAt: '2026-12-13T08:30:00.000Z',
    updatedAt: '2026-12-13T08:35:00.000Z'
  },
  {
    clientOperationId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    ownerUserId: 'user-driver-1',
    operationType: 'CREATE_DELIVERY',
    entityId: 'order-conflict',
    payloadJson: JSON.stringify({
      idempotencyKey: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      orderId: 'order-conflict',
      result: 'ENTREGADO',
      recipientName: 'Ana Torres',
      recordedAt: '2026-12-13T09:10:00.000Z'
    }),
    status: 'CONFLICTO',
    retryCount: 1,
    lastError: 'El pedido ya fue cerrado previamente en el servidor (HTTP 409)',
    createdAt: '2026-12-13T09:10:00.000Z',
    updatedAt: '2026-12-13T09:15:00.000Z'
  }
];

const MOCK_ORDERS: OrderRecord[] = [
  {
    id: 'order-local-pending',
    ownerUserId: 'user-driver-1',
    orderNumber: 'ORD-2001',
    storeId: 'store-1',
    storeName: 'Tienda La Esquina',
    scheduledDate: '2026-12-13',
    status: 'PENDIENTE',
    totalAmount: 100.0,
    notes: null,
    syncOrigin: 'LOCAL_PENDING',
    updatedAt: '2026-12-13T09:00:00.000Z'
  },
  {
    id: 'order-synced',
    ownerUserId: 'user-driver-1',
    orderNumber: 'ORD-2002',
    storeId: 'store-2',
    storeName: 'Minimarket El Sol',
    scheduledDate: '2026-12-13',
    status: 'ENTREGADO',
    totalAmount: 82.0,
    notes: null,
    syncOrigin: 'SERVER_CONFIRMED',
    updatedAt: '2026-12-13T08:35:00.000Z'
  },
  {
    id: 'order-conflict',
    ownerUserId: 'user-driver-1',
    orderNumber: 'ORD-2003',
    storeId: 'store-3',
    storeName: 'Despensa Central',
    scheduledDate: '2026-12-13',
    status: 'PENDIENTE',
    totalAmount: 55.0,
    notes: null,
    syncOrigin: 'LOCAL_PENDING',
    updatedAt: '2026-12-13T09:15:00.000Z'
  }
];

describe('Level 3 Pending Queue & Conflict UI Badges (16.4)', () => {
  it('renders differentiated PENDIENTE (no confirmada), SINCRONIZADA, and CONFLICTO badges and queue tray in OrdersScreen', async () => {
    const listOrders = jest.fn(async () => MOCK_ORDERS);
    const listPendingOperations = jest.fn(async () => MOCK_PENDING_OPS);
    const onSelectOrder = jest.fn();

    await render(
      <OrdersScreen
        userId="user-driver-1"
        listOrders={listOrders}
        listPendingOperations={listPendingOperations}
        onSelectOrder={onSelectOrder}
      />
    );

    expect(await screen.findByText('ORD-2001')).toBeTruthy();
    expect(screen.getByTestId('pending-queue-tray')).toBeTruthy();
    expect(screen.getByText(/Cola de sincronización/i)).toBeTruthy();

    expect(screen.getByTestId('order-sync-badge-order-local-pending')).toHaveTextContent(
      'PENDIENTE (no confirmada)'
    );
    expect(screen.getByTestId('order-sync-badge-order-synced')).toHaveTextContent('SINCRONIZADA');
    expect(screen.getByTestId('order-sync-badge-order-conflict')).toHaveTextContent('CONFLICTO');
  });

  it('renders CONFLICTO badge and visible last_error in OrderDetailScreen without silently marking order confirmed', async () => {
    const conflictDetail: OrderDetail = {
      ...MOCK_ORDERS[2],
      store: null,
      items: [],
      deliveries: []
    };

    const loadOrderDetail = jest.fn(async () => conflictDetail);
    const confirmDelivery = jest.fn();
    const listPendingOperations = jest.fn(async () => MOCK_PENDING_OPS);

    await render(
      <OrderDetailScreen
        userId="user-driver-1"
        orderId="order-conflict"
        connectivityState="ONLINE"
        loadOrderDetail={loadOrderDetail}
        confirmDelivery={confirmDelivery}
        listPendingOperations={listPendingOperations}
      />
    );

    expect(await screen.findByText('ORD-2003')).toBeTruthy();
    expect(screen.getByTestId('order-detail-sync-badge')).toHaveTextContent('CONFLICTO');
    expect(screen.getByTestId('order-detail-conflict-box')).toHaveTextContent(
      /El pedido ya fue cerrado previamente en el servidor \(HTTP 409\)/
    );
    expect(screen.getByTestId('order-status-badge')).toHaveTextContent('Pendiente');
  });

  it('renders PENDIENTE (no confirmada) badge in OrderDetailScreen for local pending orders', async () => {
    const pendingDetail: OrderDetail = {
      ...MOCK_ORDERS[0],
      store: null,
      items: [],
      deliveries: []
    };

    const loadOrderDetail = jest.fn(async () => pendingDetail);
    const confirmDelivery = jest.fn();
    const listPendingOperations = jest.fn(async () => MOCK_PENDING_OPS);

    await render(
      <OrderDetailScreen
        userId="user-driver-1"
        orderId="order-local-pending"
        connectivityState="OFFLINE"
        loadOrderDetail={loadOrderDetail}
        confirmDelivery={confirmDelivery}
        listPendingOperations={listPendingOperations}
        enableOfflineWriteQueue
      />
    );

    expect(await screen.findByText('ORD-2001')).toBeTruthy();
    expect(screen.getByTestId('order-detail-sync-badge')).toHaveTextContent(
      'PENDIENTE (no confirmada)'
    );
    expect(screen.getByTestId('order-status-badge')).toHaveTextContent('Pendiente');
  });

  it('renders Cola de sincronización tray in SyncScreen distinguishing PENDIENTE (no confirmada), SINCRONIZADA, and CONFLICTO', async () => {
    const connectivity: ConnectivitySnapshot = {
      state: 'ONLINE',
      hasNetwork: true,
      isBackendAvailable: true,
      lastSyncAt: '2026-12-13T09:15:00.000Z',
      lastError: null
    };

    const listPendingOperations = jest.fn(async () => MOCK_PENDING_OPS);

    await render(
      <SyncScreen
        userId="user-driver-1"
        connectivity={connectivity}
        lastSyncAt="2026-12-13T09:15:00.000Z"
        onManualSync={jest.fn()}
        onLogout={jest.fn()}
        listPendingOperations={listPendingOperations}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('sync-queue-tray')).toBeTruthy();
    });

    expect(screen.getByText('Cola de sincronización')).toBeTruthy();
    expect(
      screen.getByTestId('queue-op-badge-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    ).toHaveTextContent('PENDIENTE (no confirmada)');
    expect(
      screen.getByTestId('queue-op-badge-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
    ).toHaveTextContent('SINCRONIZADA');
    expect(
      screen.getByTestId('queue-op-badge-cccccccc-cccc-4ccc-8ccc-cccccccccccc')
    ).toHaveTextContent('CONFLICTO');
    expect(
      screen.getByText('El pedido ya fue cerrado previamente en el servidor (HTTP 409)')
    ).toBeTruthy();
  });
});
