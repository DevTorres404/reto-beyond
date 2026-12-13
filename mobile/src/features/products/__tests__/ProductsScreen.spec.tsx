import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ConnectivityBanner } from '../../../components/ConnectivityBanner';
import type { ProductRecord } from '../../../repositories/types';
import { ProductsScreen } from '../ProductsScreen';

const MOCK_PRODUCTS: ProductRecord[] = [
  {
    id: 'prod-1',
    ownerUserId: 'user-driver-1',
    sku: 'BEB-600',
    name: 'Agua Mineral 600ml',
    description: 'Agua purificada sin gas en presentación individual',
    unit: 'Caja x24',
    unitPrice: 12.5,
    status: 'ACTIVO',
    updatedAt: '2026-12-13T08:00:00.000Z'
  },
  {
    id: 'prod-2',
    ownerUserId: 'user-driver-1',
    sku: 'JUG-1000',
    name: 'Jugo Naranja 1L',
    description: 'Néctar de naranja pasteurizado',
    unit: 'Pack x12',
    unitPrice: 20.75,
    status: 'ACTIVO',
    updatedAt: '2026-12-13T08:00:00.000Z'
  }
];

describe('ProductsScreen offline catalog and local detail (13.7 / P05)', () => {
  it('searches products locally by SKU or name and displays local detail while OFFLINE', async () => {
    const searchProducts = jest.fn(async (_userId: string, query: string) => {
      const normalized = query.trim().toLowerCase();
      if (!normalized) {
        return MOCK_PRODUCTS;
      }
      return MOCK_PRODUCTS.filter(
        (product) =>
          product.sku.toLowerCase().includes(normalized) ||
          product.name.toLowerCase().includes(normalized)
      );
    });

    await render(
      <>
        <ConnectivityBanner state="OFFLINE" />
        <ProductsScreen userId="user-driver-1" searchProducts={searchProducts} />
      </>
    );

    expect(screen.getByText('Offline')).toBeTruthy();
    expect(await screen.findByText('Agua Mineral 600ml')).toBeTruthy();
    expect(screen.getByText('Jugo Naranja 1L')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('products-search-input'), 'JUG-1000');

    await waitFor(() => {
      expect(searchProducts).toHaveBeenCalledWith('user-driver-1', 'JUG-1000');
      expect(screen.queryByText('Agua Mineral 600ml')).toBeNull();
      expect(screen.getByText('Jugo Naranja 1L')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('product-card-prod-2'));

    await waitFor(() => {
      expect(screen.getByTestId('product-detail-panel-prod-2')).toBeTruthy();
      expect(screen.getByText('Néctar de naranja pasteurizado')).toBeTruthy();
      expect(screen.getByText(/Pack x12/)).toBeTruthy();
      expect(screen.getByText(/\$20\.75/)).toBeTruthy();
      expect(screen.getByText(/ACTIVO/)).toBeTruthy();
    });
  });
});
