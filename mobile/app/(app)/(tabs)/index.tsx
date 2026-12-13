import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { HomeScreen, type HomeQuickNavTarget } from '../../../src/features/home/HomeScreen';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function HomeTabRoute() {
  const { session, container } = useApp();
  const router = useRouter();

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

  if (!session) {
    return null;
  }

  return (
    <HomeScreen
      userId={session.userId}
      loadSummary={loadSummary}
      onNavigate={handleNavigate}
    />
  );
}
