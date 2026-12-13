import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import { colors, radii, spacing, typography } from '../../components/theme';
import type { OperationalSummaryView } from '../../use-cases/dashboard/GetOperationalSummaryUseCase';

export type HomeQuickNavTarget = 'route' | 'stores' | 'orders' | 'products' | 'sync';

export interface HomeScreenProps {
  userId: string;
  loadSummary: (userId: string) => Promise<OperationalSummaryView>;
  onNavigate: (target: HomeQuickNavTarget) => void;
}

export function HomeScreen({ userId, loadSummary, onNavigate }: HomeScreenProps) {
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

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <Text style={styles.overline}>RESUMEN OPERATIVO</Text>
        <Text style={styles.driverName}>{profile?.fullName ?? 'Repartidor'}</Text>
        {profile?.email ? <Text style={styles.driverMeta}>{profile.email}</Text> : null}
        <View style={styles.rolePill}>
          <Text style={styles.roleText}>{profile?.role ?? 'REPARTIDOR'}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>PEDIDOS ASIGNADOS ({summary.totalOrders})</Text>
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { borderColor: colors.accent }]}>
            <Text testID="summary-count-PENDIENTE" style={[styles.statValue, { color: colors.accent }]}>
              {summary.pendingCount}
            </Text>
            <Text style={styles.statLabel}>Pendientes</Text>
          </View>
          <View style={[styles.statCard, { borderColor: colors.success }]}>
            <Text testID="summary-count-ENTREGADO" style={[styles.statValue, { color: colors.success }]}>
              {summary.deliveredCount}
            </Text>
            <Text style={styles.statLabel}>Entregados</Text>
          </View>
          <View style={[styles.statCard, { borderColor: colors.warning }]}>
            <Text
              testID="summary-count-NO_ENTREGADO"
              style={[styles.statValue, { color: colors.warning }]}
            >
              {summary.notDeliveredCount}
            </Text>
            <Text style={styles.statLabel}>No entregados</Text>
          </View>
          <View style={[styles.statCard, { borderColor: colors.danger }]}>
            <Text
              testID="summary-count-INCIDENCIA"
              style={[styles.statValue, { color: colors.danger }]}
            >
              {summary.incidentCount}
            </Text>
            <Text style={styles.statLabel}>Incidencias</Text>
          </View>
        </View>
      </View>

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
            <Text style={styles.routeProgressLabel}>
              {activeRoute.visitedStops} / {activeRoute.totalStops} paradas
            </Text>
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

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>ACCESOS RÁPIDOS</Text>
        <View style={styles.quickNavGrid}>
          <Pressable
            testID="quick-nav-route"
            style={styles.quickNavButton}
            onPress={() => onNavigate('route')}
            accessibilityRole="button"
          >
            <Text style={styles.quickNavText}>Mi ruta</Text>
          </Pressable>
          <Pressable
            testID="quick-nav-stores"
            style={styles.quickNavButton}
            onPress={() => onNavigate('stores')}
            accessibilityRole="button"
          >
            <Text style={styles.quickNavText}>Tiendas</Text>
          </Pressable>
          <Pressable
            testID="quick-nav-orders"
            style={styles.quickNavButton}
            onPress={() => onNavigate('orders')}
            accessibilityRole="button"
          >
            <Text style={styles.quickNavText}>Pedidos</Text>
          </Pressable>
          <Pressable
            testID="quick-nav-sync"
            style={styles.quickNavButton}
            onPress={() => onNavigate('sync')}
            accessibilityRole="button"
          >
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
    gap: 4
  },
  overline: {
    ...typography.overline,
    color: colors.steel
  },
  driverName: {
    ...typography.h1,
    color: colors.ink
  },
  driverMeta: {
    ...typography.body,
    color: colors.steel
  },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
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
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  statCard: {
    width: '48%',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 2
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800'
  },
  statLabel: {
    ...typography.caption,
    color: colors.graphite
  },
  routeCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm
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
  routeProgressLabel: {
    ...typography.caption,
    color: colors.graphite,
    fontWeight: '600'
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
    minHeight: 46,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md
  },
  quickNavText: {
    ...typography.h3,
    color: colors.ink
  }
});
