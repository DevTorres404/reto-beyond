import React, { useCallback } from 'react';
import { ProductsScreen } from '../../../src/features/products/ProductsScreen';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function ProductsTabRoute() {
  const { session, container } = useApp();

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

  return <ProductsScreen userId={session.userId} searchProducts={searchProducts} />;
}
