import React, { useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { OrderDetailScreen } from '../../../src/features/orders/OrderDetailScreen';
import type { CreateDeliveryInput } from '../../../src/repositories/types';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function OrderDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, container, connectivity } = useApp();

  const loadOrderDetail = useCallback(
    async (userId: string, orderId: string) => {
      if (!container) {
        throw new Error('Application container is not ready');
      }
      return container.getOrderDetailUseCase.execute(userId, orderId);
    },
    [container]
  );

  const confirmDelivery = useCallback(
    async (userId: string, input: CreateDeliveryInput) => {
      if (!container) {
        throw new Error('Application container is not ready');
      }
      if (container.isOfflineWriteQueueEnabled) {
        return container.confirmDeliveryUseCase.executeSubmission(userId, input);
      }
      return container.confirmDeliveryUseCase.execute(userId, input);
    },
    [container]
  );

  const listPendingOperations = useCallback(
    async (userId: string) => {
      if (!container) {
        return [];
      }
      return container.listPendingOperationsUseCase.execute(userId);
    },
    [container]
  );

  const resolvedId = Array.isArray(id) ? id[0] : id;
  if (!session || !resolvedId) {
    return null;
  }

  return (
    <OrderDetailScreen
      userId={session.userId}
      orderId={resolvedId}
      connectivityState={connectivity.state}
      loadOrderDetail={loadOrderDetail}
      confirmDelivery={confirmDelivery}
      listPendingOperations={
        container?.isOfflineWriteQueueEnabled ? listPendingOperations : undefined
      }
      enableOfflineWriteQueue={container?.isOfflineWriteQueueEnabled ?? false}
    />
  );
}
