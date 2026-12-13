import React from 'react';
import { LoginScreen } from '../../src/features/auth/LoginScreen';
import { useSession } from '../../src/use-cases/AppProvider';

export default function LoginRoute() {
  const { login, authError, clearAuthError } = useSession();

  return (
    <LoginScreen
      onLogin={login}
      initialError={authError}
      onClearInitialError={clearAuthError}
    />
  );
}
