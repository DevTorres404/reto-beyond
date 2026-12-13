import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Tabs, useRouter } from 'expo-router';
import { ConnectivityBanner } from '../../../src/components/ConnectivityBanner';
import { LastSyncBadge } from '../../../src/components/LastSyncBadge';
import { colors, radii, spacing } from '../../../src/components/theme';
import { useApp } from '../../../src/use-cases/AppProvider';

export default function AuthenticatedTabsLayout() {
  const { connectivity, session, syncNow } = useApp();
  const router = useRouter();
  const lastSyncAt = connectivity.lastSyncAt ?? session?.lastSyncAt ?? null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.statusHeader}>
        <ConnectivityBanner
          state={connectivity.state}
          lastError={connectivity.lastError}
          onRetry={() => {
            void syncNow();
          }}
        />
        <View style={styles.metaBar}>
          <LastSyncBadge lastSyncAt={lastSyncAt} />
          <Pressable
            testID="open-sync-screen-button"
            style={styles.syncButton}
            onPress={() => router.push('/(app)/sync' as never)}
            accessibilityRole="button"
          >
            <Text style={styles.syncButtonText}>Sincronización</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.tabsContainer}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: colors.steel,
            tabBarStyle: styles.tabBar
          }}
        >
          <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
          <Tabs.Screen name="route" options={{ title: 'Mi ruta' }} />
          <Tabs.Screen name="stores" options={{ title: 'Tiendas' }} />
          <Tabs.Screen name="orders" options={{ title: 'Pedidos' }} />
          <Tabs.Screen name="products" options={{ title: 'Productos' }} />
        </Tabs>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.white
  },
  statusHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.line
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  syncButton: {
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4
  },
  syncButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.graphite
  },
  tabsContainer: {
    flex: 1
  },
  tabBar: {
    backgroundColor: colors.white,
    borderTopColor: colors.line,
    borderTopWidth: 1
  }
});
