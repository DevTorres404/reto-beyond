import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MoreScreen } from '../MoreScreen';

describe('MoreScreen navigation', () => {
  it('keeps stores, products and synchronization reachable', async () => {
    const onNavigate = jest.fn();
    await render(<MoreScreen onNavigate={onNavigate} />);
    for (const destination of ['stores', 'products', 'sync'] as const) {
      await fireEvent.press(screen.getByTestId(`more-nav-${destination}`));
      expect(onNavigate).toHaveBeenLastCalledWith(destination);
    }
  });
});
