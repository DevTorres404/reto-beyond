import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { AppProvider, useSession } from '../src/use-cases/AppProvider';

function RootNavigator() {
  const { session, isBootstrapping } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isBootstrapping) {
      return;
    }

    const firstSegment = segments[0];
    const inAuthGroup = firstSegment === '(auth)';
    const inAppGroup = firstSegment === '(app)';

    if (session && !inAppGroup) {
      router.replace('/(app)/(tabs)' as never);
    } else if (!session && !inAuthGroup) {
      router.replace('/(auth)/login' as never);
    }
  }, [isBootstrapping, router, segments, session]);

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <AppProvider>
      <RootNavigator />
    </AppProvider>
  );
}
