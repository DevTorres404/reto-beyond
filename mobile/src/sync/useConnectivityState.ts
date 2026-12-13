import { useSyncExternalStore } from 'react';
import {
  ConnectivityAndSyncManager,
  ConnectivitySnapshot
} from './ConnectivityAndSyncManager';

/**
 * React hook subscribing to ConnectivityAndSyncManager state snapshots
 * with tear-free updates via useSyncExternalStore.
 */
export function useConnectivityState(
  manager: ConnectivityAndSyncManager
): ConnectivitySnapshot {
  return useSyncExternalStore(
    (onStoreChange) => manager.subscribe(onStoreChange),
    () => manager.getSnapshot(),
    () => manager.getSnapshot()
  );
}
