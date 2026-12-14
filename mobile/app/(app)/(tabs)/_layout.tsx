import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Tabs, useRouter } from 'expo-router';
import {
  HomeIcon,
  MoreIcon,
  OrdersIcon,
  ProductsIcon,
  RouteIcon,
  StoreIcon,
  SyncIcon
} from '../../../src/components/AppIcons';
import { ConnectivityBanner } from '../../../src/components/ConnectivityBanner';
import { LastSyncBadge } from '../../../src/components/LastSyncBadge';
import { colors, radii, spacing } from '../../../src/components/theme';
import { useApp } from '../../../src/use-cases/AppProvider';

interface TabIconBadgeProps {
  focused: boolean;
  children: React.ReactNode;
}

function TabIconBadge({ focused, children }: TabIconBadgeProps) {
  return (
    <View style={[styles.tabIconPill, focused ? styles.tabIconPillActive : null]}>
      {children}
    </View>
  );
}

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
            <SyncIcon size={13} color={colors.graphite} />
            <Text style={styles.syncButtonText}>Sincronizar</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.tabsContainer}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.ink,
            tabBarInactiveTintColor: colors.steel,
            tabBarStyle: styles.tabBar,
            tabBarLabelStyle: styles.tabBarLabel,
            tabBarItemStyle: styles.tabBarItem
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: 'Inicio',
              tabBarIcon: ({ focused }) => (
                <TabIconBadge focused={focused}>
                  <HomeIcon size={18} color={focused ? colors.accent : colors.steel} />
                </TabIconBadge>
              )
            }}
          />
          <Tabs.Screen
            name="route"
            options={{
              title: 'Mi ruta',
              tabBarIcon: ({ focused }) => (
                <TabIconBadge focused={focused}>
                  <RouteIcon size={18} color={focused ? colors.accent : colors.steel} />
                </TabIconBadge>
              )
            }}
          />
          <Tabs.Screen
            name="stores"
            options={{
              href: null,
              title: 'Tiendas',
              tabBarIcon: ({ focused }) => (
                <TabIconBadge focused={focused}>
                  <StoreIcon size={18} color={focused ? colors.accent : colors.steel} />
                </TabIconBadge>
              )
            }}
          />
          <Tabs.Screen
            name="orders"
            options={{
              title: 'Pedidos',
              tabBarIcon: ({ focused }) => (
                <TabIconBadge focused={focused}>
                  <OrdersIcon size={18} color={focused ? colors.accent : colors.steel} />
                </TabIconBadge>
              )
            }}
          />
          <Tabs.Screen
            name="products"
            options={{
              href: null,
              title: 'Productos',
              tabBarIcon: ({ focused }) => (
                <TabIconBadge focused={focused}>
                  <ProductsIcon size={18} color={focused ? colors.accent : colors.steel} />
                </TabIconBadge>
              )
            }}
          />
          <Tabs.Screen
            name="more"
            options={{
              title: 'Más',
              tabBarIcon: ({ focused }) => (
                <TabIconBadge focused={focused}>
                  <MoreIcon size={22} color={focused ? colors.accent : colors.steel} />
                </TabIconBadge>
              )
            }}
          />
        </Tabs>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.mist
  },
  statusHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs + 2,
    paddingBottom: spacing.sm,
    gap: 6,
    backgroundColor: colors.mist,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 5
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
    borderTopWidth: 1,
    minHeight: 76,
    paddingTop: 10
  },
  tabBarItem: {
    gap: 2
  },
  tabBarLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2
  },
  tabIconPill: {
    width: 56,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tabIconPillActive: {
    backgroundColor: colors.accentSoft
  }
});
