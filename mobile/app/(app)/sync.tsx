import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { SyncScreen } from '../../src/features/sync/SyncScreen';
import { useApp } from '../../src/use-cases/AppProvider';

export default function SyncRoute() {
  const { session, container, connectivity, syncNow, logout } = useApp();
  const router = useRouter();

  const handleManualSync = useCallback(async () => {
    return syncNow();
  }, [syncNow]);

  const handleLogout = useCallback(async () => {
    await logout();
    router.replace('/(auth)/login' as never);
  }, [logout, router]);

  const listPendingOperations = useCallback(
    async (userId: string) => {
      if (!container) {
        return [];
      }
      return container.listPendingOperationsUseCase.execute(userId);
    },
    [container]
  );

  if (!session) {
    return null;
  }

  return (
    <SyncScreen
      userId={session.userId}
      connectivity={connectivity}
      lastSyncAt={session.lastSyncAt}
      onManualSync={handleManualSync}
      onLogout={handleLogout}
      driverRole={session.role}
      listPendingOperations={
        container?.isOfflineWriteQueueEnabled ? listPendingOperations : undefined
      }
    />
  );
}
