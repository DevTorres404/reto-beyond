import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { MapPinIcon, NavigationIcon, WifiOffIcon } from '../../components/AppIcons';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import { openStoreInGoogleMaps } from '../../components/googleMapsLink';
import {
  colors,
  getVisitStatusStyle,
  orderStatusLabels,
  radii,
  shadows,
  spacing,
  typography,
  visitStatusLabels
} from '../../components/theme';
import { useRefreshOnSyncOrFocus } from '../../components/useFocusRefresh';
import type { RouteStopRecord, RouteWithStops } from '../../repositories/types';

export interface RouteScreenProps {
  userId: string;
  loadCurrentRoute: (userId: string) => Promise<RouteWithStops | null>;
  onOpenStore: (storeId: string) => void;
  onOpenOrder: (orderId: string) => void;
  lastSyncAt?: string | null;
  isOffline?: boolean;
  connectivityState?: 'ONLINE' | 'OFFLINE' | 'BACKEND_UNAVAILABLE' | 'SYNCING' | 'SYNC_ERROR';
  focusVersion?: number;
}

function getRouteStatusLabel(status: RouteWithStops['status']): string {
  switch (status) {
    case 'EN_PROGRESO':
      return 'En curso';
    case 'COMPLETADA':
      return 'Completada';
    default:
      return 'Asignada';
  }
}

export function RouteScreen({
  userId,
  loadCurrentRoute,
  onOpenStore,
  onOpenOrder,
  lastSyncAt = null,
  isOffline = false,
  connectivityState,
  focusVersion = 0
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
  const totalStops = orderedStops.length;
  const visitedStops = orderedStops.filter((stop) => stop.visitStatus === 'VISITADA').length;
  const progressPercent = totalStops > 0 ? Math.round((visitedStops / totalStops) * 100) : 0;
  const nextStop = orderedStops.find((stop) => stop.visitStatus === 'PENDIENTE') ?? null;
  const showOfflineNote =
    isOffline || connectivityState === 'OFFLINE' || connectivityState === 'BACKEND_UNAVAILABLE';

  const renderStop = ({ item }: { item: RouteStopRecord }) => {
    const statusStyle = getVisitStatusStyle(item.visitStatus);
    const isNextPending = nextStop?.id === item.id;

    return (
      <View
        testID={`route-stop-order-${item.stopOrder}`}
        style={[styles.stopCard, isNextPending ? styles.stopCardHighlighted : null]}
      >
        <View style={styles.stopHeader}>
          <View
            style={[
              styles.orderBubble,
              item.visitStatus === 'VISITADA'
                ? styles.orderBubbleDone
                : isNextPending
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
              <Text style={styles.storeAddress} numberOfLines={2}>
                {item.storeAddress}
              </Text>
            </View>
          </View>
          <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
            <Text style={[styles.badgeText, { color: statusStyle.text }]}>
              {visitStatusLabels[item.visitStatus]}
            </Text>
          </View>
        </View>

        {item.orderNumber ? (
          <Text style={styles.orderMeta}>
            Pedido {item.orderNumber}{' '}
            {item.orderStatus ? `· ${orderStatusLabels[item.orderStatus]}` : ''}
          </Text>
        ) : null}

        <Pressable
          testID={`open-maps-stop-${item.stopOrder}`}
          style={styles.mapsButton}
          onPress={() => {
            void openStoreInGoogleMaps(item.storeName, item.storeAddress);
          }}
          accessibilityRole="button"
        >
          <NavigationIcon size={15} color={colors.ink} />
          <Text style={styles.mapsButtonText}>Abrir en Google Maps</Text>
        </Pressable>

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
          {/* Route Header Card */}
          <View style={styles.routeHeader}>
            <View style={styles.routeHeaderTop}>
              <View style={styles.routeHeaderTitleWrap}>
                <Text style={styles.overline}>{route.code}</Text>
                <Text style={styles.routeTitle}>{route.name}</Text>
                <Text style={styles.routeMeta}>Fecha: {route.routeDate}</Text>
              </View>
              <View style={styles.routeStatusBadge}>
                <Text style={styles.routeStatusBadgeText}>
                  {getRouteStatusLabel(route.status)}
                </Text>
              </View>
            </View>

            <View style={styles.progressHeaderRow}>
              <Text style={styles.progressLabel}>
                {visitedStops} / {totalStops} visitadas
              </Text>
              <Text style={styles.progressPercent}>{progressPercent}%</Text>
            </View>

            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
              style={styles.progressTrack}
            >
              <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
            </View>

            {showOfflineNote ? (
              <View testID="route-offline-maps-note" style={styles.offlineNote}>
                <WifiOffIcon size={14} color={colors.onDark} />
                <Text style={styles.offlineNoteText}>
                  Direcciones disponibles sin conexión · Abrir Google Maps requiere red o mapa
                  descargado
                </Text>
              </View>
            ) : null}
          </View>

          {/* Highlighted Next Stop Card */}
          {nextStop ? (
            <View testID="route-next-stop-card" style={styles.nextStopCard}>
              <View style={styles.nextStopHeader}>
                <Text style={styles.nextStopOverline}>PRÓXIMA PARADA</Text>
                <View style={styles.nextStopPill}>
                  <View style={styles.nextStopDot} />
                  <Text style={styles.nextStopPillText}>Parada #{nextStop.stopOrder}</Text>
                </View>
              </View>

              <Text style={styles.nextStopStoreName}>
                #{nextStop.stopOrder} · {nextStop.storeName}
              </Text>

              <View style={styles.addressRow}>
                <MapPinIcon size={13} color={colors.accent} />
                <Text style={styles.nextStopAddress} numberOfLines={2}>
                  {nextStop.storeAddress}
                </Text>
              </View>

              {nextStop.orderNumber ? (
                <Text style={styles.orderMeta}>Pedido {nextStop.orderNumber}</Text>
              ) : null}

              <View style={styles.actionsRow}>
                <Pressable
                  testID="route-next-stop-open-maps"
                  style={styles.nextStopMapsButton}
                  onPress={() => {
                    void openStoreInGoogleMaps(nextStop.storeName, nextStop.storeAddress);
                  }}
                  accessibilityRole="button"
                >
                  <NavigationIcon size={15} color={colors.ink} />
                  <Text style={styles.mapsButtonText}>Abrir en Google Maps</Text>
                </Pressable>

                {nextStop.orderId ? (
                  <Pressable
                    testID="route-next-stop-order-button"
                    style={styles.primaryButton}
                    onPress={() => onOpenOrder(nextStop.orderId as string)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.primaryButtonText}>Ver pedido</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          <View style={styles.listSectionHeader}>
            <Text style={styles.listSectionTitle}>Tus paradas</Text>
            <Text style={styles.listSectionCount}>{totalStops} en total</Text>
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
    padding: spacing.xl,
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
  routeHeader: {
    backgroundColor: colors.ink,
    borderRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.md,
    ...shadows.sm
  },
  routeHeaderTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  routeHeaderTitleWrap: {
    flex: 1,
    gap: 2
  },
  overline: {
    ...typography.overline,
    color: colors.onDark
  },
  routeTitle: {
    ...typography.h2,
    color: colors.white
  },
  routeMeta: {
    ...typography.caption,
    color: colors.onDark
  },
  routeStatusBadge: {
    backgroundColor: colors.darkSurface,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    flexShrink: 1
  },
  routeStatusBadgeText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.lime
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  progressLabel: {
    ...typography.body,
    color: colors.onDark
  },
  progressPercent: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    color: colors.lime
  },
  progressTrack: {
    height: 6,
    backgroundColor: colors.darkSurface,
    borderRadius: radii.pill,
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.lime,
    borderRadius: radii.pill
  },
  offlineNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.darkSurface,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  offlineNoteText: {
    ...typography.caption,
    color: colors.onDark,
    flex: 1
  },
  nextStopCard: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.accent,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadows.sm
  },
  nextStopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  nextStopOverline: {
    ...typography.overline,
    color: colors.accent
  },
  nextStopPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.mist,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4
  },
  nextStopDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accent
  },
  nextStopPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.ink
  },
  nextStopStoreName: {
    ...typography.h3,
    color: colors.ink
  },
  nextStopAddress: {
    ...typography.caption,
    color: colors.graphite,
    flex: 1
  },
  nextStopMapsButton: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radii.md,
    backgroundColor: colors.mist,
    paddingHorizontal: spacing.sm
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
    borderWidth: 0,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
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
    fontSize: 13,
    fontWeight: '700'
  },
  orderMeta: {
    ...typography.caption,
    color: colors.graphite,
    fontWeight: '600'
  },
  mapsButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radii.md,
    backgroundColor: colors.mist,
    paddingHorizontal: spacing.md
  },
  mapsButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  secondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink
  },
  primaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  primaryButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.white
  }
});
