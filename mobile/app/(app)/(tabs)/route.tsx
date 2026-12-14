import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useFocusRefreshVersion } from '../../../src/components/useFocusRefresh';
import { RouteScreen } from '../../../src/features/route/RouteScreen';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function RouteTabRoute() {
  const { session, container, connectivity } = useApp();
  const router = useRouter();
  const focusVersion = useFocusRefreshVersion();

  const loadCurrentRoute = useCallback(
    async (userId: string) => {
      if (!container) {
        throw new Error('Application container is not ready');
      }
      return container.getCurrentRouteUseCase.execute(userId);
    },
    [container]
  );

  const handleOpenStore = useCallback(
    (storeId: string) => {
      router.push(`/(app)/stores/${storeId}` as never);
    },
    [router]
  );

  const handleOpenOrder = useCallback(
    (orderId: string) => {
      router.push(`/(app)/orders/${orderId}` as never);
    },
    [router]
  );

  if (!session) {
    return null;
  }

  const lastSyncAt = connectivity.lastSyncAt ?? session.lastSyncAt ?? null;
  const isOffline =
    connectivity.state === 'OFFLINE' || connectivity.state === 'BACKEND_UNAVAILABLE';

  return (
    <RouteScreen
      userId={session.userId}
      loadCurrentRoute={loadCurrentRoute}
      onOpenStore={handleOpenStore}
      onOpenOrder={handleOpenOrder}
      lastSyncAt={lastSyncAt}
      isOffline={isOffline}
      connectivityState={connectivity.state}
      focusVersion={focusVersion}
    />
  );
}
