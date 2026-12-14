import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

/**
 * Increments a monotonic counter each time an expo-router screen regains focus
 * (skipping the initial mount focus so screens do not double-fetch).
 */
export function useFocusRefreshVersion(): number {
  const [version, setVersion] = useState(0);
  const hasMountedFocusRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!hasMountedFocusRef.current) {
        hasMountedFocusRef.current = true;
        return;
      }
      setVersion((current) => current + 1);
    }, [])
  );

  return version;
}

/**
 * Re-runs a local SQLite loader whenever either `lastSyncAt` or `focusVersion`
 * changes after initial mount. Safe to call in isolated Jest tests without
 * NavigationContext.
 */
export function useRefreshOnSyncOrFocus(
  onRefresh: () => void | Promise<void>,
  lastSyncAt?: string | null,
  focusVersion?: number
): void {
  const prevRef = useRef<{ lastSyncAt?: string | null; focusVersion?: number }>({
    lastSyncAt,
    focusVersion
  });

  useEffect(() => {
    const syncChanged =
      prevRef.current.lastSyncAt !== lastSyncAt && lastSyncAt !== undefined && lastSyncAt !== null;
    const focusChanged =
      prevRef.current.focusVersion !== focusVersion &&
      focusVersion !== undefined &&
      focusVersion > 0;

    prevRef.current = { lastSyncAt, focusVersion };

    if (syncChanged || focusChanged) {
      void onRefresh();
    }
  }, [focusVersion, lastSyncAt, onRefresh]);
}
