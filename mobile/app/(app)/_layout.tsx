import React from 'react';
import { Stack } from 'expo-router';
import { colors } from '../../src/components/theme';

export default function AuthenticatedAppLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: colors.white },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '700', fontSize: 16 },
        headerShadowVisible: false
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="stores/[id]"
        options={{ headerShown: true, title: 'Detalle de tienda' }}
      />
      <Stack.Screen
        name="orders/[id]"
        options={{ headerShown: true, title: 'Detalle de pedido' }}
      />
      <Stack.Screen
        name="sync"
        options={{ headerShown: true, title: 'Sincronización' }}
      />
    </Stack>
  );
}
