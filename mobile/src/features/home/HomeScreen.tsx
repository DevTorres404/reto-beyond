import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import {
  CheckIcon,
  ClockIcon,
  MapPinIcon,
  NavigationIcon,
  OrdersIcon,
  ProductsIcon,
  RouteIcon,
  StoreIcon,
  SyncIcon
} from '../../components/AppIcons';
import { BrandLogo } from '../../components/BrandLogo';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import { openStoreInGoogleMaps } from '../../components/googleMapsLink';
import {
  colors,
  getInitials,
  radii,
  spacing,
  typography
} from '../../components/theme';
import { useRefreshOnSyncOrFocus } from '../../components/useFocusRefresh';
import type { OperationalSummaryView } from '../../use-cases/dashboard/GetOperationalSummaryUseCase';

export type HomeQuickNavTarget = 'route' | 'stores' | 'orders' | 'products' | 'sync';

export interface HomeScreenProps {
  userId: string;
  loadSummary: (userId: string) => Promise<OperationalSummaryView>;
  onNavigate: (target: HomeQuickNavTarget) => void;
  onOpenOrder?: (orderId: string) => void;
  lastSyncAt?: string | null;
  focusVersion?: number;
}

export function HomeScreen({
  userId,
  loadSummary,
  onNavigate,
  onOpenOrder,
  lastSyncAt = null,
  focusVersion = 0
}: HomeScreenProps) {
  const [data, setData] = useState<OperationalSummaryView | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await loadSummary(userId);
      setData(result);
    } catch {
      setErrorMessage('No se pudo cargar el resumen operativo local.');
    } finally {
      setIsLoading(false);
    }
  }, [loadSummary, userId]);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  useRefreshOnSyncOrFocus(fetchSummary, lastSyncAt, focusVersion);

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="small" color={colors.accent} />
        <Text style={styles.loadingText}>Cargando resumen operativo...</Text>
      </View>
    );
  }

  if (errorMessage || !data) {
    return (
      <View style={styles.padded}>
        <EmptyOrErrorState
          variant="error"
          title="Error al cargar inicio"
          description={errorMessage ?? 'No se encontró información operativa.'}
          onRetry={() => {
            void fetchSummary();
          }}
        />
      </View>
    );
  }

  const { profile, summary, activeRoute } = data;
  const progressPercent =
    activeRoute && activeRoute.totalStops > 0
      ? Math.round((activeRoute.visitedStops / activeRoute.totalStops) * 100)
      : 0;
  const nextStop = activeRoute?.nextStop ?? null;
  const driverName = profile?.fullName ?? 'Repartidor';

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Driver header card */}
      <View style={styles.headerCard}>
        <View style={styles.headerRow}>
          <View style={styles.driverAvatar}>
            <Text style={styles.driverAvatarText}>{getInitials(driverName)}</Text>
          </View>
          <View style={styles.driverInfo}>
            <Text style={styles.overline}>Qué bueno verte en ruta</Text>
            <Text style={styles.driverName}>{driverName}</Text>
            {profile?.email ? (
              <Text style={styles.driverMeta} numberOfLines={1}>
                {profile.email}
              </Text>
            ) : null}
          </View>
          <BrandLogo size={44} wordmark={false} />
        </View>
      </View>

      {/* Active route progress card */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tu recorrido de hoy</Text>
        {activeRoute ? (
          <View style={styles.routeCard}>
            <View style={styles.routeHead}>
              <View style={styles.routeTitleWrap}>
                <Text style={styles.routeCode}>{activeRoute.code}</Text>
                <Text style={styles.routeName}>{activeRoute.name}</Text>
              </View>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>{activeRoute.status === 'EN_PROGRESO' ? 'En curso' : activeRoute.status === 'COMPLETADA' ? 'Completada' : 'Asignada'}</Text>
              </View>
            </View>

            <View style={styles.progressHeaderRow}>
              <Text style={styles.routeProgressLabel}>
                {activeRoute.visitedStops} / {activeRoute.totalStops} paradas
              </Text>
              <Text style={styles.progressPercentText}>{progressPercent}%</Text>
            </View>

            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: progressPercent }} style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
            </View>
          </View>
        ) : (
          <EmptyOrErrorState
            title="Sin ruta asignada"
            description="No hay una ruta activa en la base local."
          />
        )}
      </View>

      {/* Highlighted Next Stop hero card */}
      {nextStop ? (
        <View testID="home-next-stop-card" style={styles.nextStopCard}>
          <View style={styles.nextStopHead}>
            <Text style={styles.nextStopOverline}>PRÓXIMA PARADA</Text>
            <View style={styles.nextStopBadge}>
              <View style={styles.nextStopDot} />
              <Text style={styles.nextStopBadgeText}>Parada #{nextStop.stopOrder}</Text>
            </View>
          </View>

          <View style={styles.nextStopBody}>
            <View style={styles.nextStopAvatar}>
              <Text style={styles.nextStopAvatarText}>{getInitials(nextStop.storeName)}</Text>
            </View>
            <View style={styles.nextStopInfo}>
              <Text style={styles.nextStopName}>{nextStop.storeName}</Text>
              <View style={styles.nextStopAddressRow}>
                <MapPinIcon size={13} color={colors.accent} />
                <Text style={styles.nextStopAddress} numberOfLines={2}>
                  {nextStop.storeAddress}
                </Text>
              </View>
              {nextStop.orderNumber ? (
                <Text style={styles.nextStopOrderMeta}>Pedido {nextStop.orderNumber}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.nextStopActions}>
            <Pressable
              testID="home-open-maps-next-stop"
              style={styles.nextStopSecondaryBtn}
              onPress={() => {
                void openStoreInGoogleMaps(nextStop.storeName, nextStop.storeAddress);
              }}
              accessibilityRole="button"
            >
              <NavigationIcon size={16} color={colors.ink} />
              <Text style={styles.nextStopSecondaryBtnText}>Abrir en Google Maps</Text>
            </Pressable>

            {nextStop.orderId && onOpenOrder ? (
              <Pressable
                testID="home-next-stop-order-button"
                style={styles.nextStopPrimaryBtn}
                onPress={() => onOpenOrder(nextStop.orderId as string)}
                accessibilityRole="button"
              >
                <Text style={styles.nextStopPrimaryBtnText}>Ver pedido</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* 3-column primary KPI strip + secondary breakdown */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Así va tu jornada</Text>

        <View style={styles.kpiStrip}>
          <View style={styles.kpiTile}>
            <View style={[styles.kpiIconBox, { backgroundColor: colors.accentSoft }]}>
              <ClockIcon size={16} color={colors.accent} />
            </View>
            <Text testID="summary-count-PENDIENTE" style={[styles.kpiValue, { color: colors.accent }]}>
              {summary.pendingCount}
            </Text>
            <Text style={styles.kpiLabel}>Pendientes</Text>
          </View>

          <View style={styles.kpiTile}>
            <View style={[styles.kpiIconBox, { backgroundColor: colors.successSoft }]}>
              <CheckIcon size={16} color={colors.success} />
            </View>
            <Text
              testID="summary-count-ENTREGADO"
              style={[styles.kpiValue, { color: colors.success }]}
            >
              {summary.deliveredCount}
            </Text>
            <Text style={styles.kpiLabel}>Entregados</Text>
          </View>

          <View style={styles.kpiTile}>
            <View style={[styles.kpiIconBox, { backgroundColor: colors.mist }]}>
              <ProductsIcon size={16} color={colors.ink} />
            </View>
            <Text testID="summary-count-TOTAL" style={[styles.kpiValue, { color: colors.ink }]}>
              {summary.totalOrders}
            </Text>
            <Text style={styles.kpiLabel}>Total</Text>
          </View>
        </View>

        <View style={styles.secondaryStatsRow}>
          <View style={[styles.secondaryStatCard, { borderColor: '#f6d186' }]}>
            <Text style={styles.secondaryStatLabel}>No entregados</Text>
            <Text
              testID="summary-count-NO_ENTREGADO"
              style={[styles.secondaryStatValue, { color: colors.warning }]}
            >
              {summary.notDeliveredCount}
            </Text>
          </View>
          <View style={[styles.secondaryStatCard, { borderColor: '#f5b4b4' }]}>
            <Text style={styles.secondaryStatLabel}>Incidencias</Text>
            <Text
              testID="summary-count-INCIDENCIA"
              style={[styles.secondaryStatValue, { color: colors.danger }]}
            >
              {summary.incidentCount}
            </Text>
          </View>
        </View>
      </View>

      {/* Quick access grid */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>ACCESOS RÁPIDOS</Text>
        <View style={styles.quickNavGrid}>
          <Pressable
            testID="quick-nav-route"
            style={styles.quickNavButton}
            onPress={() => onNavigate('route')}
            accessibilityRole="button"
          >
            <View style={[styles.quickNavIcon, { backgroundColor: colors.accentSoft }]}>
              <RouteIcon size={18} color={colors.accent} />
            </View>
            <Text style={styles.quickNavText}>Mi ruta</Text>
          </Pressable>

          <Pressable
            testID="quick-nav-stores"
            style={styles.quickNavButton}
            onPress={() => onNavigate('stores')}
            accessibilityRole="button"
          >
            <View style={[styles.quickNavIcon, { backgroundColor: colors.mist }]}>
              <StoreIcon size={18} color={colors.ink} />
            </View>
            <Text style={styles.quickNavText}>Tiendas</Text>
          </Pressable>

          <Pressable
            testID="quick-nav-orders"
            style={styles.quickNavButton}
            onPress={() => onNavigate('orders')}
            accessibilityRole="button"
          >
            <View style={[styles.quickNavIcon, { backgroundColor: colors.successSoft }]}>
              <OrdersIcon size={18} color={colors.success} />
            </View>
            <Text style={styles.quickNavText}>Pedidos</Text>
          </Pressable>

          <Pressable
            testID="quick-nav-sync"
            style={styles.quickNavButton}
            onPress={() => onNavigate('sync')}
            accessibilityRole="button"
          >
            <View style={[styles.quickNavIcon, { backgroundColor: colors.infoSoft }]}>
              <SyncIcon size={18} color={colors.info} />
            </View>
            <Text style={styles.quickNavText}>Sincronización</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.mist
  },
  content: {
    padding: spacing.xl, gap: spacing.xxl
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
  headerCard: {
    paddingVertical: spacing.sm
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md
  },
  driverAvatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center'
  },
  driverAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.accent
  },
  driverInfo: {
    flex: 1,
    gap: 2
  },
  overline: {
    ...typography.overline,
    color: colors.steel
  },
  driverName: {
    ...typography.h1, color: colors.ink
  },
  driverMeta: {
    ...typography.caption,
    color: colors.steel
  },
  section: {
    gap: spacing.sm
  },
  sectionTitle: {
    ...typography.h2, color: colors.ink
  },
  kpiStrip: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  kpiTile: {
    flex: 1, backgroundColor: colors.white, borderRadius: radii.lg, paddingVertical: spacing.lg, paddingHorizontal: spacing.xs, alignItems: 'center', gap: 5
  },
  kpiIconBox: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2
  },
  kpiValue: {
    fontSize: 30, fontWeight: '700', lineHeight: 36, letterSpacing: -1
  },
  kpiLabel: {
    ...typography.caption,
    color: colors.graphite,
    fontWeight: '600'
  },
  secondaryStatsRow: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  secondaryStatCard: {
    flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4, padding: spacing.sm
  },
  secondaryStatLabel: {
    ...typography.caption,
    color: colors.graphite,
    fontWeight: '600'
  },
  secondaryStatValue: {
    fontSize: 16,
    fontWeight: '800'
  },
  nextStopCard: {
    backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: radii.xl, padding: spacing.xl, gap: spacing.lg
  },
  nextStopHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  nextStopOverline: {
    ...typography.overline,
    color: colors.accent
  },
  nextStopBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.mist, borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: 5
  },
  nextStopDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accent
  },
  nextStopBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.ink
  },
  nextStopBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md
  },
  nextStopAvatar: {
    width: 52, height: 52, borderRadius: radii.lg, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center'
  },
  nextStopAvatarText: {
    fontSize: 18, fontWeight: '700', color: colors.accent
  },
  nextStopInfo: {
    flex: 1,
    gap: 2
  },
  nextStopName: {
    ...typography.h2,
    color: colors.ink
  },
  nextStopAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  nextStopAddress: {
    ...typography.caption,
    color: colors.graphite,
    flex: 1
  },
  nextStopOrderMeta: {
    ...typography.caption,
    color: colors.steel,
    fontWeight: '600'
  },
  nextStopActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  nextStopPrimaryBtn: {
    flex: 1, minHeight: 50, borderRadius: radii.md, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', padding: spacing.sm
  },
  nextStopPrimaryBtnText: {
    fontSize: 14, fontWeight: '700', color: colors.white
  },
  nextStopSecondaryBtn: {
    flex: 1, minHeight: 50, flexDirection: 'row', gap: 7, borderRadius: radii.md, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center', padding: spacing.sm
  },
  nextStopSecondaryBtnText: {
    fontSize: 14, fontWeight: '600', color: colors.ink, flexShrink: 1, textAlign: 'center'
  },
  routeCard: {
    backgroundColor: colors.ink, borderRadius: radii.xl, padding: spacing.xxl, gap: spacing.lg, overflow: 'hidden'
  },
  routeHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  routeTitleWrap: {
    flex: 1,
    gap: 2
  },
  routeCode: {
    ...typography.overline, color: colors.onDark
  },
  routeName: {
    ...typography.h2, color: colors.white
  },
  statusBadge: {
    backgroundColor: colors.darkSurface, borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: 6, flexShrink: 1
  },
  statusBadgeText: {
    ...typography.caption, fontWeight: '600', color: colors.lime
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  routeProgressLabel: {
    ...typography.body, color: colors.onDark
  },
  progressPercentText: {
    fontSize: 30, lineHeight: 36, color: colors.lime, fontWeight: '700', letterSpacing: -1
  },
  progressTrack: {
    height: 6, backgroundColor: colors.darkSurface, borderRadius: radii.pill, overflow: 'hidden'
  },
  progressFill: {
    height: '100%', backgroundColor: colors.lime, borderRadius: radii.pill
  },
  quickNavGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  quickNavButton: {
    width: '48%', minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.white, borderRadius: radii.lg, padding: spacing.md
  },
  quickNavIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center'
  },
  quickNavText: {
    ...typography.h3,
    color: colors.ink,
    flexShrink: 1
  }
});
