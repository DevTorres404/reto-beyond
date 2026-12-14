import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useFocusRefreshVersion } from '../../../src/components/useFocusRefresh';
import { StoresScreen } from '../../../src/features/stores/StoresScreen';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function StoresTabRoute() {
  const { session, container, connectivity } = useApp();
  const router = useRouter();
  const focusVersion = useFocusRefreshVersion();

  const searchStores = useCallback(
    async (userId: string, query: string) => {
      if (!container) {
        throw new Error('Application container is not ready');
      }
      return container.searchStoresUseCase.execute(userId, query);
    },
    [container]
  );

  const handleSelectStore = useCallback(
    (storeId: string) => {
      router.push(`/(app)/stores/${storeId}` as never);
    },
    [router]
  );

  if (!session) {
    return null;
  }

  const lastSyncAt = connectivity.lastSyncAt ?? session.lastSyncAt ?? null;

  return (
    <StoresScreen
      userId={session.userId}
      searchStores={searchStores}
      onSelectStore={handleSelectStore}
      lastSyncAt={lastSyncAt}
      focusVersion={focusVersion}
    />
  );
}
