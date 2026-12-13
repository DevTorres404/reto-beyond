import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import {
  resolveOrderSyncVisualState,
  SyncStatusBadge
} from '../../components/SyncStatusBadge';
import { colors, radii, spacing, typography } from '../../components/theme';
import type { OrderRecord, OrderStatus } from '../../repositories/types';
import type { PendingOperation } from '../../sync/PendingOperationQueue';

export type OrderStatusFilter = 'TODOS' | OrderStatus;

const ORDER_FILTERS: readonly OrderStatusFilter[] = [
  'TODOS',
  'PENDIENTE',
  'ENTREGADO',
  'NO_ENTREGADO',
  'INCIDENCIA'
];

const ORDER_STATUS_COLORS: Record<OrderStatus, { bg: string; text: string }> = {
  PENDIENTE: { bg: colors.accentSoft, text: colors.accent },
  ENTREGADO: { bg: colors.successSoft, text: colors.success },
  NO_ENTREGADO: { bg: colors.warningSoft, text: colors.warning },
  INCIDENCIA: { bg: colors.dangerSoft, text: colors.danger }
};

export interface OrdersScreenProps {
  userId: string;
  listOrders: (userId: string, status?: OrderStatus | 'TODOS') => Promise<OrderRecord[]>;
  listPendingOperations?: (userId: string) => Promise<PendingOperation[]>;
  onSelectOrder: (orderId: string) => void;
}

export function OrdersScreen({
  userId,
  listOrders,
  listPendingOperations,
  onSelectOrder
}: OrdersScreenProps) {
  const [selectedFilter, setSelectedFilter] = useState<OrderStatusFilter>('TODOS');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [pendingOps, setPendingOps] = useState<PendingOperation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadOrders = useCallback(
    async (filter: OrderStatusFilter) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const [result, ops] = await Promise.all([
          listOrders(userId, filter),
          listPendingOperations ? listPendingOperations(userId) : Promise.resolve([])
        ]);
        setOrders(result);
        setPendingOps(ops);
      } catch {
        setErrorMessage('No se pudieron consultar los pedidos locales.');
      } finally {
        setIsLoading(false);
      }
    },
    [listOrders, listPendingOperations, userId]
  );

  useEffect(() => {
    void loadOrders(selectedFilter);
  }, [loadOrders, selectedFilter]);

  const pendingCount = pendingOps.filter(
    (op) => op.status === 'PENDIENTE' || op.status === 'ENVIANDO' || op.status === 'ERROR'
  ).length;
  const conflictCount = pendingOps.filter((op) => op.status === 'CONFLICTO').length;
  const showSyncBadges = Boolean(listPendingOperations);

  const renderOrder = ({ item }: { item: OrderRecord }) => {
    const badgeStyle = ORDER_STATUS_COLORS[item.status];
    const orderOps = pendingOps.filter((op) => op.entityId === item.id);
    const shouldShowSyncBadge = showSyncBadges || item.syncOrigin === 'LOCAL_PENDING';

    return (
      <Pressable
        testID={`order-card-${item.id}`}
        style={styles.card}
        onPress={() => onSelectOrder(item.id)}
        accessibilityRole="button"
      >
        <View style={styles.cardHead}>
          <Text style={styles.orderNumber}>{item.orderNumber}</Text>
          <View style={[styles.badge, { backgroundColor: badgeStyle.bg }]}>
            <Text style={[styles.badgeText, { color: badgeStyle.text }]}>{item.status}</Text>
          </View>
        </View>
        <Text style={styles.storeName}>{item.storeName}</Text>
        {shouldShowSyncBadge ? (
          <SyncStatusBadge
            testID={`order-sync-badge-${item.id}`}
            state={resolveOrderSyncVisualState(item.syncOrigin, orderOps)}
          />
        ) : null}
        <View style={styles.metaRow}>
          <Text style={styles.metaText}>Fecha: {item.scheduledDate}</Text>
          <Text style={styles.totalText}>${item.totalAmount.toFixed(2)}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Pedidos</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
        >
          {ORDER_FILTERS.map((filter) => {
            const isActive = selectedFilter === filter;
            return (
              <Pressable
                key={filter}
                testID={`order-filter-${filter}`}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => setSelectedFilter(filter)}
                accessibilityRole="button"
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                  {filter}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.loadingText}>Cargando pedidos locales...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.padded}>
          <EmptyOrErrorState
            variant="error"
            title="Error al cargar pedidos"
            description={errorMessage}
            onRetry={() => {
              void loadOrders(selectedFilter);
            }}
          />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.listContent}
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrder}
          ListHeaderComponent={
            pendingCount > 0 || conflictCount > 0 ? (
              <View testID="pending-queue-tray" style={styles.queueTray}>
                <Text style={styles.queueTrayTitle}>Cola de sincronización</Text>
                <Text style={styles.queueTrayText}>
                  {pendingCount} pendiente(s) sin confirmar · {conflictCount} conflicto(s)
                </Text>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyOrErrorState
              title="Sin pedidos"
              description={
                selectedFilter === 'TODOS'
                  ? 'No hay pedidos asignados en la base local.'
                  : `No hay pedidos con estado ${selectedFilter} en la base local.`
              }
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.mist
  },
  header: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: spacing.sm
  },
  screenTitle: {
    ...typography.h1,
    color: colors.ink
  },
  filtersRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.mist
  },
  filterChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.graphite
  },
  filterChipTextActive: {
    color: colors.white
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm
  },
  loadingText: {
    ...typography.caption,
    color: colors.steel
  },
  padded: {
    padding: spacing.lg
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md
  },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 6
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  orderNumber: {
    ...typography.h3,
    color: colors.ink
  },
  badge: {
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700'
  },
  storeName: {
    ...typography.body,
    color: colors.graphite,
    fontWeight: '600'
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  metaText: {
    ...typography.caption,
    color: colors.steel
  },
  totalText: {
    ...typography.h3,
    color: colors.ink
  },
  queueTray: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 2
  },
  queueTrayTitle: {
    ...typography.h3,
    color: colors.warning
  },
  queueTrayText: {
    ...typography.caption,
    color: colors.graphite
  }
});
