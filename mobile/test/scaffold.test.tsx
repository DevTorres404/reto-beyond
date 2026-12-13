import { render, screen } from '@testing-library/react-native';
import IndexScreen from '../app/index';

describe('mobile scaffold', () => {
  it('renders a native entry screen', async () => {
    await render(<IndexScreen />);
    expect(screen.getByText('RutaStock')).toBeTruthy();
  });
});
