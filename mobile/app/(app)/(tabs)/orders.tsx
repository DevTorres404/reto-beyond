import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useFocusRefreshVersion } from '../../../src/components/useFocusRefresh';
import { OrdersScreen } from '../../../src/features/orders/OrdersScreen';
import type { OrderStatus } from '../../../src/repositories/types';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function OrdersTabRoute() {
  const { session, container, connectivity } = useApp();
  const router = useRouter();
  const focusVersion = useFocusRefreshVersion();

  const listOrders = useCallback(
    async (userId: string, status?: OrderStatus | 'TODOS') => {
      if (!container) {
        throw new Error('Application container is not ready');
      }
      return container.listAssignedOrdersUseCase.execute(userId, status);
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

  const handleSelectOrder = useCallback(
    (orderId: string) => {
      router.push(`/(app)/orders/${orderId}` as never);
    },
    [router]
  );

  if (!session) {
    return null;
  }

  const lastSyncAt = connectivity.lastSyncAt ?? session.lastSyncAt ?? null;

  return (
    <OrdersScreen
      userId={session.userId}
      listOrders={listOrders}
      listPendingOperations={
        container?.isOfflineWriteQueueEnabled ? listPendingOperations : undefined
      }
      onSelectOrder={handleSelectOrder}
      lastSyncAt={lastSyncAt}
      focusVersion={focusVersion}
    />
  );
}
