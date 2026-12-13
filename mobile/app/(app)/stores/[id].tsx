import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StoreDetailScreen } from '../../../src/features/stores/StoreDetailScreen';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function StoreDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, container } = useApp();
  const router = useRouter();

  const loadStoreDetail = useCallback(
    async (userId: string, storeId: string) => {
      if (!container) {
        throw new Error('Application container is not ready');
      }
      return container.getStoreDetailUseCase.execute(userId, storeId);
    },
    [container]
  );

  const handleOpenOrder = useCallback(
    (orderId: string) => {
      router.push(`/(app)/orders/${orderId}` as never);
    },
    [router]
  );

  const resolvedId = Array.isArray(id) ? id[0] : id;
  if (!session || !resolvedId) {
    return null;
  }

  return (
    <StoreDetailScreen
      userId={session.userId}
      storeId={resolvedId}
      loadStoreDetail={loadStoreDetail}
      onOpenOrder={handleOpenOrder}
    />
  );
}
