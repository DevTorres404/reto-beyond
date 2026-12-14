import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ConnectivityBanner } from '../../../components/ConnectivityBanner';
import type {
  CreateDeliveryInput,
  DeliveryConfirmedResponseDto,
  OrderDetail,
  OrderRecord,
  OrderStatus
} from '../../../repositories/types';
import type { ConnectivityState } from '../../../sync/ConnectivityAndSyncManager';
import { OrderDetailScreen } from '../OrderDetailScreen';
import { OrdersScreen } from '../OrdersScreen';

const MOCK_ORDERS: OrderRecord[] = [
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
  },
  {
    id: 'order-2',
    ownerUserId: 'user-driver-1',
    orderNumber: 'ORD-1002',
    storeId: 'store-2',
    storeName: 'Minimarket El Sol',
    scheduledDate: '2026-12-13',
    status: 'ENTREGADO',
    totalAmount: 82.0,
    notes: null,
    syncOrigin: 'SERVER_CONFIRMED',
    updatedAt: '2026-12-13T09:15:00.000Z'
  },
  {
    id: 'order-3',
    ownerUserId: 'user-driver-1',
    orderNumber: 'ORD-1003',
    storeId: 'store-3',
    storeName: 'Despensa Central',
    scheduledDate: '2026-12-13',
    status: 'INCIDENCIA',
    totalAmount: 60.25,
    notes: 'Local cerrado temporalmente',
    syncOrigin: 'SERVER_CONFIRMED',
    updatedAt: '2026-12-13T10:00:00.000Z'
  }
];

const MOCK_ORDER_DETAIL: OrderDetail = {
  ...MOCK_ORDERS[0],
  store: {
    id: 'store-1',
    ownerUserId: 'user-driver-1',
    code: 'ST-001',
    name: 'Tienda La Esquina',
    address: 'Av. Principal 101',
    reference: 'Frente al parque',
    contactName: 'María López',
    contactPhone: '0991112222',
    zone: 'Norte',
    status: 'ACTIVO',
    updatedAt: '2026-12-13T08:00:00.000Z'
  },
  items: [
    {
      id: 'item-1',
      ownerUserId: 'user-driver-1',
      orderId: 'order-1',
      productId: 'prod-1',
      productSku: 'SKU-001',
      productName: 'Agua Mineral 600ml',
      productUnit: 'Caja x24',
      quantity: 5,
      unitPrice: 12.5,
      lineSubtotal: 62.5
    },
    {
      id: 'item-2',
      ownerUserId: 'user-driver-1',
      orderId: 'order-1',
      productId: 'prod-2',
      productSku: 'SKU-002',
      productName: 'Jugo Naranja 1L',
      productUnit: 'Pack x12',
      quantity: 4,
      unitPrice: 20.75,
      lineSubtotal: 83.0
    }
  ],
  deliveries: []
};

describe('OrdersScreen and OrderDetailScreen (13.5, 13.6 / P05, P06)', () => {
  it('filters assigned orders locally by status and handles empty state while OFFLINE (P05)', async () => {
    const listOrders = jest.fn(async (_userId: string, status?: OrderStatus | 'TODOS') => {
      if (!status || status === 'TODOS') {
        return MOCK_ORDERS;
      }
      return MOCK_ORDERS.filter((o) => o.status === status);
    });
    const onSelectOrder = jest.fn();

    await render(
      <>
        <ConnectivityBanner state="OFFLINE" />
        <OrdersScreen
          userId="user-driver-1"
          listOrders={listOrders}
          onSelectOrder={onSelectOrder}
        />
      </>
    );

    expect(screen.getByText('Offline')).toBeTruthy();
    expect(await screen.findByText('ORD-1001')).toBeTruthy();
    expect(screen.getByText('ORD-1002')).toBeTruthy();
    expect(screen.getByText('ORD-1003')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('order-filter-PENDIENTE'));
    await waitFor(() => {
      expect(listOrders).toHaveBeenCalledWith('user-driver-1', 'PENDIENTE');
      expect(screen.getByText('ORD-1001')).toBeTruthy();
      expect(screen.queryByText('ORD-1002')).toBeNull();
    });

    await fireEvent.press(screen.getByTestId('order-filter-NO_ENTREGADO'));
    await waitFor(() => {
      expect(listOrders).toHaveBeenCalledWith('user-driver-1', 'NO_ENTREGADO');
      expect(screen.getByText(/Sin pedidos/i)).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('order-filter-TODOS'));
    expect(await screen.findByText('ORD-1001')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('order-card-order-1'));
    expect(onSelectOrder).toHaveBeenCalledWith('order-1');
  });

  it('confirms delivery online (201) and updates order status to ENTREGADO', async () => {
    let currentDetail: OrderDetail = { ...MOCK_ORDER_DETAIL };
    const loadOrderDetail = jest.fn(async () => currentDetail);
    const confirmedResponse: DeliveryConfirmedResponseDto = {
      idempotentReplay: false,
      delivery: {
        id: 'del-1',
        idempotencyKey: '11111111-1111-4111-8111-111111111111',
        orderId: 'order-1',
        routeStopId: null,
        driverId: 'user-driver-1',
        result: 'ENTREGADO',
        recipientName: 'María López',
        notes: 'Recibido conforme',
        recordedAt: '2026-12-13T11:00:00.000Z',
        confirmedAt: '2026-12-13T11:00:01.000Z'
      },
      updatedOrder: {
        id: 'order-1',
        status: 'ENTREGADO',
        updatedAt: '2026-12-13T11:00:01.000Z'
      },
      updatedRouteStop: null
    };

    const confirmDelivery = jest.fn(async (_userId: string, _input: CreateDeliveryInput) => {
      currentDetail = {
        ...currentDetail,
        status: 'ENTREGADO',
        deliveries: [
          {
            id: confirmedResponse.delivery.id,
            ownerUserId: 'user-driver-1',
            idempotencyKey: confirmedResponse.delivery.idempotencyKey,
            orderId: 'order-1',
            routeStopId: null,
            result: 'ENTREGADO',
            recipientName: 'María López',
            notes: 'Recibido conforme',
            recordedAt: confirmedResponse.delivery.recordedAt,
            confirmedAt: confirmedResponse.delivery.confirmedAt
          }
        ]
      };
      return confirmedResponse;
    });

    await render(
      <OrderDetailScreen
        userId="user-driver-1"
        orderId="order-1"
        connectivityState="ONLINE"
        loadOrderDetail={loadOrderDetail}
        confirmDelivery={confirmDelivery}
      />
    );

    expect(await screen.findByText('ORD-1001')).toBeTruthy();
    expect(screen.getByText('Agua Mineral 600ml')).toBeTruthy();
    expect(screen.getByText('Jugo Naranja 1L')).toBeTruthy();
    expect(screen.getByText(/\$145\.50/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('open-delivery-modal-button'));
    expect(await screen.findByTestId('delivery-recipient-input')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('delivery-recipient-input'), 'María López');
    await fireEvent.changeText(screen.getByTestId('delivery-notes-input'), 'Recibido conforme');
    await fireEvent.press(screen.getByTestId('submit-delivery-button'));

    await waitFor(() => {
      expect(confirmDelivery).toHaveBeenCalledWith(
        'user-driver-1',
        expect.objectContaining({
          orderId: 'order-1',
          result: 'ENTREGADO',
          recipientName: 'María López',
          notes: 'Recibido conforme'
        })
      );
      expect(screen.getByTestId('order-status-badge')).toHaveTextContent('Entregado');
    });
  });

  it.each<ConnectivityState>(['OFFLINE', 'BACKEND_UNAVAILABLE'])(
    'blocks delivery confirmation in %s state, informs server confirmation is required, and keeps order PENDIENTE (RF11, P06)',
    async (connectivityState) => {
      const loadOrderDetail = jest.fn(async () => MOCK_ORDER_DETAIL);
      const confirmDelivery = jest.fn();

      await render(
        <OrderDetailScreen
          userId="user-driver-1"
          orderId="order-1"
          connectivityState={connectivityState}
          loadOrderDetail={loadOrderDetail}
          confirmDelivery={confirmDelivery}
        />
      );

      expect(await screen.findByText('ORD-1001')).toBeTruthy();
      expect(screen.getByTestId('order-status-badge')).toHaveTextContent('Pendiente');
      expect(screen.getByText(/Se requiere confirmación del servidor/i)).toBeTruthy();

      await fireEvent.press(screen.getByTestId('open-delivery-modal-button'));
      expect(screen.queryByTestId('submit-delivery-button')).toBeNull();
      expect(confirmDelivery).not.toHaveBeenCalled();
      expect(screen.getByTestId('order-status-badge')).toHaveTextContent('Pendiente');
    }
  );

  it('keeps order PENDIENTE and displays server confirmation error when POST /api/deliveries fails/times out (RF11, P06)', async () => {
    const loadOrderDetail = jest.fn(async () => MOCK_ORDER_DETAIL);
    const confirmDelivery = jest
      .fn()
      .mockRejectedValue(new Error('Request timed out contacting server'));

    await render(
      <OrderDetailScreen
        userId="user-driver-1"
        orderId="order-1"
        connectivityState="ONLINE"
        loadOrderDetail={loadOrderDetail}
        confirmDelivery={confirmDelivery}
      />
    );

    expect(await screen.findByText('ORD-1001')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('open-delivery-modal-button'));
    await fireEvent.changeText(screen.getByTestId('delivery-recipient-input'), 'María López');
    await fireEvent.press(screen.getByTestId('submit-delivery-button'));

    await waitFor(() => {
      expect(confirmDelivery).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('delivery-error-banner')).toBeTruthy();
      expect(screen.getByText(/Se requiere confirmación del servidor/i)).toBeTruthy();
    });

    expect(screen.getByTestId('order-status-badge')).toHaveTextContent('Pendiente');
  });
});
