import React from 'react';
import { useRouter } from 'expo-router';
import { MoreScreen } from '../../../src/features/more/MoreScreen';

export default function MoreRoute() {
  const router = useRouter();
  return <MoreScreen onNavigate={(target) => {
    if (target === 'sync') router.push('/(app)/sync' as never);
    else if (target === 'stores') router.push('/(app)/(tabs)/stores' as never);
    else router.push('/(app)/(tabs)/products' as never);
  }} />;
}
