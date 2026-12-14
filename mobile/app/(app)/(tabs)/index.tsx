import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useFocusRefreshVersion } from '../../../src/components/useFocusRefresh';
import { HomeScreen, type HomeQuickNavTarget } from '../../../src/features/home/HomeScreen';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function HomeTabRoute() {
  const { session, container, connectivity } = useApp();
  const router = useRouter();
  const focusVersion = useFocusRefreshVersion();

  const loadSummary = useCallback(
    async (userId: string) => {
      if (!container) {
        throw new Error('Application container is not ready');
      }
      return container.getOperationalSummaryUseCase.execute(userId);
    },
    [container]
  );

  const handleNavigate = useCallback(
    (target: HomeQuickNavTarget) => {
      switch (target) {
        case 'route':
          router.push('/(app)/(tabs)/route' as never);
          break;
        case 'stores':
          router.push('/(app)/(tabs)/stores' as never);
          break;
        case 'orders':
          router.push('/(app)/(tabs)/orders' as never);
          break;
        case 'products':
          router.push('/(app)/(tabs)/products' as never);
          break;
        case 'sync':
          router.push('/(app)/sync' as never);
          break;
      }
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

  return (
    <HomeScreen
      userId={session.userId}
      loadSummary={loadSummary}
      onNavigate={handleNavigate}
      onOpenOrder={handleOpenOrder}
      lastSyncAt={lastSyncAt}
      focusVersion={focusVersion}
    />
  );
}
