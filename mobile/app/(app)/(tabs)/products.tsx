import React, { useCallback } from 'react';
import { useFocusRefreshVersion } from '../../../src/components/useFocusRefresh';
import { ProductsScreen } from '../../../src/features/products/ProductsScreen';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function ProductsTabRoute() {
  const { session, container, connectivity } = useApp();
  const focusVersion = useFocusRefreshVersion();

  const searchProducts = useCallback(
    async (userId: string, query: string) => {
      if (!container) {
        throw new Error('Application container is not ready');
      }
      return container.searchProductsUseCase.execute(userId, query);
    },
    [container]
  );

  if (!session) {
    return null;
  }

  const lastSyncAt = connectivity.lastSyncAt ?? session.lastSyncAt ?? null;

  return (
    <ProductsScreen
      userId={session.userId}
      searchProducts={searchProducts}
      lastSyncAt={lastSyncAt}
      focusVersion={focusVersion}
    />
  );
}
