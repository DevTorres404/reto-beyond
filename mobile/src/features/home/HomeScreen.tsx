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
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import {
  colors,
  getInitials,
  radii,
  shadows,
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
            <Text style={styles.overline}>RESUMEN OPERATIVO</Text>
            <Text style={styles.driverName}>{driverName}</Text>
            {profile?.email ? (
              <Text style={styles.driverMeta} numberOfLines={1}>
                {profile.email}
              </Text>
            ) : null}
          </View>
          <View style={styles.rolePill}>
            <Text style={styles.roleText}>{profile?.role ?? 'REPARTIDOR'}</Text>
          </View>
        </View>
      </View>

      {/* 3-column primary KPI strip + secondary breakdown */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>PEDIDOS ASIGNADOS ({summary.totalOrders})</Text>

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
              testID="home-next-stop-map-button"
              style={styles.nextStopPrimaryBtn}
              onPress={() => onNavigate('route')}
              accessibilityRole="button"
            >
              <NavigationIcon size={14} color={colors.white} />
              <Text style={styles.nextStopPrimaryBtnText}>Ver en mapa</Text>
            </Pressable>

            {nextStop.orderId && onOpenOrder ? (
              <Pressable
                testID="home-next-stop-order-button"
                style={styles.nextStopSecondaryBtn}
                onPress={() => onOpenOrder(nextStop.orderId as string)}
                accessibilityRole="button"
              >
                <Text style={styles.nextStopSecondaryBtnText}>Ver pedido</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Active route progress card */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>RUTA ACTIVA</Text>
        {activeRoute ? (
          <View style={styles.routeCard}>
            <View style={styles.routeHead}>
              <View style={styles.routeTitleWrap}>
                <Text style={styles.routeCode}>{activeRoute.code}</Text>
                <Text style={styles.routeName}>{activeRoute.name}</Text>
              </View>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>{activeRoute.status}</Text>
              </View>
            </View>

            <View style={styles.progressHeaderRow}>
              <Text style={styles.routeProgressLabel}>
                {activeRoute.visitedStops} / {activeRoute.totalStops} paradas
              </Text>
              <Text style={styles.progressPercentText}>{progressPercent}%</Text>
            </View>

            <View style={styles.progressTrack}>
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
    padding: spacing.lg,
    gap: spacing.lg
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
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
    ...shadows.sm
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md
  },
  driverAvatar: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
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
    ...typography.h2,
    color: colors.ink
  },
  driverMeta: {
    ...typography.caption,
    color: colors.steel
  },
  rolePill: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm
  },
  roleText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.accent
  },
  section: {
    gap: spacing.sm
  },
  sectionTitle: {
    ...typography.overline,
    color: colors.steel
  },
  kpiStrip: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  kpiTile: {
    flex: 1,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: 4,
    ...shadows.sm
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
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 26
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
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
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
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: '#f8c4b2',
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadows.sm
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.white,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3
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
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center'
  },
  nextStopAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.ink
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
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.md
  },
  nextStopPrimaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.white
  },
  nextStopSecondaryBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md
  },
  nextStopSecondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.ink
  },
  routeCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadows.sm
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
    ...typography.overline,
    color: colors.accent
  },
  routeName: {
    ...typography.h2,
    color: colors.ink
  },
  statusBadge: {
    backgroundColor: colors.successSoft,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.success
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  routeProgressLabel: {
    ...typography.caption,
    color: colors.graphite,
    fontWeight: '600'
  },
  progressPercentText: {
    ...typography.caption,
    color: colors.accent,
    fontWeight: '700'
  },
  progressTrack: {
    height: 8,
    backgroundColor: colors.mist,
    borderRadius: radii.pill,
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: radii.pill
  },
  quickNavGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  quickNavButton: {
    width: '48%',
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...shadows.sm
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
