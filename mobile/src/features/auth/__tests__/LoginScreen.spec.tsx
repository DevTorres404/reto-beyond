import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LoginScreen } from '../LoginScreen';

describe('LoginScreen (13.2)', () => {
  it('toggles password visibility without changing the entered password', async () => {
    await render(<LoginScreen onLogin={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId('login-password-input'), 'sample-secret');
    expect(screen.getByTestId('login-password-input').props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(screen.getByTestId('login-password-input').props.secureTextEntry).toBe(false);
    expect(screen.getByTestId('login-password-input').props.value).toBe('sample-secret');
    await fireEvent.press(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(screen.getByTestId('login-password-input').props.secureTextEntry).toBe(true);
  });
  it('submits credentials, shows finite loading state, and invokes onLogin', async () => {
    let resolveLogin: () => void = () => undefined;
    const onLogin = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveLogin = resolve;
        })
    );

    await render(<LoginScreen onLogin={onLogin} />);

    await fireEvent.changeText(
      screen.getByTestId('login-email-input'),
      'carlos.mendoza@rutastock.local'
    );
    await fireEvent.changeText(screen.getByTestId('login-password-input'), 'RutaStock2026!');
    await fireEvent.press(screen.getByTestId('login-submit-button'));

    expect(onLogin).toHaveBeenCalledWith({
      email: 'carlos.mendoza@rutastock.local',
      password: 'RutaStock2026!'
    });
    expect(screen.getByTestId('login-loading-indicator')).toBeTruthy();

    resolveLogin();
    await waitFor(() => {
      expect(screen.queryByTestId('login-loading-indicator')).toBeNull();
    });
  });

  it('shows clear message when credentials are invalid (401)', async () => {
    const unauthorizedError = Object.assign(new Error('Unauthorized'), {
      code: 'AUTH_UNAUTHORIZED',
      statusCode: 401
    });
    const onLogin = jest.fn().mockRejectedValue(unauthorizedError);

    await render(<LoginScreen onLogin={onLogin} />);

    await fireEvent.changeText(
      screen.getByTestId('login-email-input'),
      'carlos.mendoza@rutastock.local'
    );
    await fireEvent.changeText(screen.getByTestId('login-password-input'), 'wrong-pass');
    await fireEvent.press(screen.getByTestId('login-submit-button'));

    expect(
      await screen.findByText(/Credenciales inválidas/i)
    ).toBeTruthy();
  });

  it('shows clear message when device is OFFLINE', async () => {
    const offlineError = Object.assign(new Error('No network'), {
      code: 'NETWORK_OFFLINE'
    });
    const onLogin = jest.fn().mockRejectedValue(offlineError);

    await render(<LoginScreen onLogin={onLogin} />);

    await fireEvent.changeText(
      screen.getByTestId('login-email-input'),
      'carlos.mendoza@rutastock.local'
    );
    await fireEvent.changeText(screen.getByTestId('login-password-input'), 'RutaStock2026!');
    await fireEvent.press(screen.getByTestId('login-submit-button'));

    expect(
      await screen.findByText(/Sin conexión a Internet/i)
    ).toBeTruthy();
  });

  it('shows clear message when backend is unavailable (BACKEND_UNAVAILABLE)', async () => {
    const backendError = Object.assign(new Error('Service unavailable'), {
      code: 'BACKEND_UNAVAILABLE',
      statusCode: 503
    });
    const onLogin = jest.fn().mockRejectedValue(backendError);

    await render(<LoginScreen onLogin={onLogin} />);

    await fireEvent.changeText(
      screen.getByTestId('login-email-input'),
      'carlos.mendoza@rutastock.local'
    );
    await fireEvent.changeText(screen.getByTestId('login-password-input'), 'RutaStock2026!');
    await fireEvent.press(screen.getByTestId('login-submit-button'));

    expect(
      await screen.findByText(/servidor no está disponible/i)
    ).toBeTruthy();
  });
});
