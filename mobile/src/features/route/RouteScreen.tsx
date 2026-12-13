import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import { colors, radii, spacing, typography } from '../../components/theme';
import type { RouteStopRecord, RouteWithStops, VisitStatus } from '../../repositories/types';

export interface RouteScreenProps {
  userId: string;
  loadCurrentRoute: (userId: string) => Promise<RouteWithStops | null>;
  onOpenStore: (storeId: string) => void;
  onOpenOrder: (orderId: string) => void;
}

const VISIT_STATUS_COLORS: Record<VisitStatus, { bg: string; text: string }> = {
  PENDIENTE: { bg: colors.accentSoft, text: colors.accent },
  VISITADA: { bg: colors.successSoft, text: colors.success },
  OMITIDA: { bg: colors.warningSoft, text: colors.warning }
};

export function RouteScreen({
  userId,
  loadCurrentRoute,
  onOpenStore,
  onOpenOrder
}: RouteScreenProps) {
  const [route, setRoute] = useState<RouteWithStops | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchRoute = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await loadCurrentRoute(userId);
      setRoute(result);
    } catch {
      setErrorMessage('No se pudo cargar la ruta desde la base local.');
    } finally {
      setIsLoading(false);
    }
  }, [loadCurrentRoute, userId]);

  useEffect(() => {
    void fetchRoute();
  }, [fetchRoute]);

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="small" color={colors.accent} />
        <Text style={styles.loadingText}>Cargando ruta...</Text>
      </View>
    );
  }

  if (errorMessage) {
    return (
      <View style={styles.padded}>
        <EmptyOrErrorState
          variant="error"
          title="Error al cargar Mi ruta"
          description={errorMessage}
          onRetry={() => {
            void fetchRoute();
          }}
        />
      </View>
    );
  }

  if (!route) {
    return (
      <View style={styles.padded}>
        <EmptyOrErrorState
          title="Sin ruta activa"
          description="No tienes una ruta asignada en la base local."
        />
      </View>
    );
  }

  const orderedStops = [...route.stops].sort((a, b) => a.stopOrder - b.stopOrder);

  const renderStop = ({ item }: { item: RouteStopRecord }) => {
    const statusStyle = VISIT_STATUS_COLORS[item.visitStatus];

    return (
      <View testID={`route-stop-order-${item.stopOrder}`} style={styles.stopCard}>
        <View style={styles.stopHeader}>
          <View style={styles.orderBubble}>
            <Text style={styles.orderBubbleText}>{item.stopOrder}</Text>
          </View>
          <View style={styles.stopTitleWrap}>
            <Text style={styles.storeName}>{item.storeName}</Text>
            <Text style={styles.storeAddress}>{item.storeAddress}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
            <Text style={[styles.badgeText, { color: statusStyle.text }]}>{item.visitStatus}</Text>
          </View>
        </View>

        {item.orderNumber ? (
          <Text style={styles.orderMeta}>
            Pedido {item.orderNumber} {item.orderStatus ? `· ${item.orderStatus}` : ''}
          </Text>
        ) : null}

        <View style={styles.actionsRow}>
          <Pressable
            testID={`route-stop-store-${item.storeId}`}
            style={styles.secondaryButton}
            onPress={() => onOpenStore(item.storeId)}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryButtonText}>Ver tienda</Text>
          </Pressable>

          {item.orderId ? (
            <Pressable
              testID={`route-stop-order-link-${item.orderId}`}
              style={styles.primaryButton}
              onPress={() => onOpenOrder(item.orderId as string)}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>Ver pedido</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <FlatList
      style={styles.root}
      contentContainerStyle={styles.content}
      data={orderedStops}
      keyExtractor={(item) => item.id}
      renderItem={renderStop}
      ListHeaderComponent={
        <View style={styles.routeHeader}>
          <Text style={styles.overline}>{route.code}</Text>
          <Text style={styles.routeTitle}>{route.name}</Text>
          <Text style={styles.routeMeta}>
            Fecha: {route.routeDate} · Estado: {route.status}
          </Text>
        </View>
      }
      ListEmptyComponent={
        <EmptyOrErrorState
          title="Ruta sin paradas"
          description="Esta ruta no tiene paradas registradas."
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.mist
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.mist
  },
  loadingText: {
    ...typography.caption,
    color: colors.steel
  },
  padded: {
    flex: 1,
    padding: spacing.lg,
    backgroundColor: colors.mist
  },
  routeHeader: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 4
  },
  overline: {
    ...typography.overline,
    color: colors.accent
  },
  routeTitle: {
    ...typography.h1,
    color: colors.ink
  },
  routeMeta: {
    ...typography.caption,
    color: colors.steel
  },
  stopCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm
  },
  stopHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  orderBubble: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center'
  },
  orderBubbleText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700'
  },
  stopTitleWrap: {
    flex: 1,
    gap: 2
  },
  storeName: {
    ...typography.h3,
    color: colors.ink
  },
  storeAddress: {
    ...typography.caption,
    color: colors.steel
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
  orderMeta: {
    ...typography.caption,
    color: colors.graphite,
    fontWeight: '600'
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  secondaryButton: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.ink
  },
  primaryButton: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  primaryButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.white
  }
});
