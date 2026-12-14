import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { MapPinIcon } from '../../components/AppIcons';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import { OfflineRouteMap } from '../../components/OfflineRouteMap';
import {
  colors,
  getVisitStatusStyle,
  radii,
  shadows,
  spacing,
  typography
} from '../../components/theme';
import { useRefreshOnSyncOrFocus } from '../../components/useFocusRefresh';
import type { RouteStopRecord, RouteWithStops } from '../../repositories/types';

export type RouteViewMode = 'map' | 'list';

export interface RouteScreenProps {
  userId: string;
  loadCurrentRoute: (userId: string) => Promise<RouteWithStops | null>;
  onOpenStore: (storeId: string) => void;
  onOpenOrder: (orderId: string) => void;
  lastSyncAt?: string | null;
  isOffline?: boolean;
  focusVersion?: number;
}

export function RouteScreen({
  userId,
  loadCurrentRoute,
  onOpenStore,
  onOpenOrder,
  lastSyncAt = null,
  isOffline = false,
  focusVersion = 0
}: RouteScreenProps) {
  const [route, setRoute] = useState<RouteWithStops | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<RouteViewMode>('map');
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);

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

  useRefreshOnSyncOrFocus(fetchRoute, lastSyncAt, focusVersion);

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
  const defaultSelectedId =
    orderedStops.find((stop) => stop.visitStatus === 'PENDIENTE')?.id ??
    orderedStops[0]?.id ??
    null;
  const activeStopId =
    selectedStopId && orderedStops.some((stop) => stop.id === selectedStopId)
      ? selectedStopId
      : defaultSelectedId;

  const renderStop = ({ item }: { item: RouteStopRecord }) => {
    const statusStyle = getVisitStatusStyle(item.visitStatus);
    const isHighlighted = viewMode === 'map' && item.id === activeStopId;

    return (
      <View
        testID={`route-stop-order-${item.stopOrder}`}
        style={[styles.stopCard, isHighlighted ? styles.stopCardHighlighted : null]}
      >
        <View style={styles.stopHeader}>
          <View
            style={[
              styles.orderBubble,
              item.visitStatus === 'VISITADA'
                ? styles.orderBubbleDone
                : isHighlighted
                  ? styles.orderBubbleActive
                  : null
            ]}
          >
            <Text style={styles.orderBubbleText}>{item.stopOrder}</Text>
          </View>
          <View style={styles.stopTitleWrap}>
            <Text style={styles.storeName}>{item.storeName}</Text>
            <View style={styles.addressRow}>
              <MapPinIcon size={12} color={colors.steel} />
              <Text style={styles.storeAddress} numberOfLines={1}>
                {item.storeAddress}
              </Text>
            </View>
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
        <View style={styles.headerStack}>
          <View style={styles.segmentedWrap}>
            <Pressable
              testID="route-view-map"
              style={[styles.segmentBtn, viewMode === 'map' ? styles.segmentBtnActive : null]}
              onPress={() => setViewMode('map')}
              accessibilityRole="button"
            >
              <Text
                style={[styles.segmentText, viewMode === 'map' ? styles.segmentTextActive : null]}
              >
                Mapa
              </Text>
            </Pressable>
            <Pressable
              testID="route-view-list"
              style={[styles.segmentBtn, viewMode === 'list' ? styles.segmentBtnActive : null]}
              onPress={() => setViewMode('list')}
              accessibilityRole="button"
            >
              <Text
                style={[styles.segmentText, viewMode === 'list' ? styles.segmentTextActive : null]}
              >
                Lista
              </Text>
            </Pressable>
          </View>

          {viewMode === 'map' ? (
            <OfflineRouteMap
              route={route}
              selectedStopId={activeStopId}
              onSelectStop={(stop) => setSelectedStopId(stop.id)}
              onOpenStore={onOpenStore}
              onOpenOrder={onOpenOrder}
              lastSyncAt={lastSyncAt}
              isOffline={isOffline}
              embedMode
            />
          ) : (
            <View style={styles.routeHeader}>
              <Text style={styles.overline}>{route.code}</Text>
              <Text style={styles.routeTitle}>{route.name}</Text>
              <Text style={styles.routeMeta}>
                Fecha: {route.routeDate} · Estado: {route.status}
              </Text>
            </View>
          )}

          <View style={styles.listSectionHeader}>
            <Text style={styles.listSectionTitle}>PARADAS DE LA RUTA</Text>
            <Text style={styles.listSectionCount}>{orderedStops.length} en total</Text>
          </View>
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
  headerStack: {
    gap: spacing.md,
    marginBottom: spacing.xs
  },
  segmentedWrap: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    padding: 3,
    ...shadows.sm
  },
  segmentBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center'
  },
  segmentBtnActive: {
    backgroundColor: colors.ink
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.steel
  },
  segmentTextActive: {
    color: colors.white
  },
  routeHeader: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 4,
    ...shadows.sm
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
  listSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs
  },
  listSectionTitle: {
    ...typography.overline,
    color: colors.steel
  },
  listSectionCount: {
    ...typography.caption,
    color: colors.steel,
    fontWeight: '600'
  },
  stopCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadows.sm
  },
  stopCardHighlighted: {
    borderColor: colors.accent,
    borderWidth: 1.5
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
  orderBubbleDone: {
    backgroundColor: colors.success
  },
  orderBubbleActive: {
    backgroundColor: colors.accent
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
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  storeAddress: {
    ...typography.caption,
    color: colors.steel,
    flex: 1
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
