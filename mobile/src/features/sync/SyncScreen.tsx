import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { SyncIcon } from '../../components/AppIcons';
import { BrandLogo } from '../../components/BrandLogo';
import { ConnectivityBanner } from '../../components/ConnectivityBanner';
import { LastSyncBadge } from '../../components/LastSyncBadge';
import {
  resolveOperationVisualState,
  SyncStatusBadge
} from '../../components/SyncStatusBadge';
import {
  colors,
  getInitials,
  radii,
  shadows,
  spacing,
  typography
} from '../../components/theme';
import type { ConnectivitySnapshot } from '../../sync/ConnectivityAndSyncManager';
import type { FullSyncResult } from '../../sync/FullSyncService';
import type { PendingOperation } from '../../sync/PendingOperationQueue';

export interface SyncScreenProps {
  userId: string;
  connectivity: ConnectivitySnapshot;
  lastSyncAt: string | null;
  onManualSync: (userId: string) => Promise<FullSyncResult | null>;
  onLogout: () => Promise<void>;
  listPendingOperations?: (userId: string) => Promise<PendingOperation[]>;
  driverName?: string | null;
  driverRole?: string | null;
}

export function SyncScreen({
  userId,
  connectivity,
  lastSyncAt,
  onManualSync,
  onLogout,
  listPendingOperations,
  driverName = null,
  driverRole = null
}: SyncScreenProps) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingOps, setPendingOps] = useState<PendingOperation[]>([]);

  const effectiveLastSyncAt = connectivity.lastSyncAt ?? lastSyncAt;

  const refreshQueue = useCallback(async () => {
    if (!listPendingOperations) {
      return;
    }
    try {
      const ops = await listPendingOperations(userId);
      setPendingOps(ops);
    } catch {
      // Non-blocking queue read error
    }
  }, [listPendingOperations, userId]);

  useEffect(() => {
    void refreshQueue();
  }, [refreshQueue]);

  const handleManualSync = async () => {
    setIsSyncing(true);
    setFeedbackMessage(null);
    setSyncError(null);
    try {
      const result = await onManualSync(userId);
      if (result) {
        setFeedbackMessage(
          `Sincronización completada (${result.ordersCount} pedidos, ${result.storesCount} tiendas, ${result.productsCount} productos).`
        );
      }
    } catch (error) {
      const reason =
        error instanceof Error && error.message.trim().length > 0
          ? error.message
          : 'No se pudo completar la sincronización con el servidor.';
      setSyncError(reason);
    } finally {
      await refreshQueue();
      setIsSyncing(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.screenTitle}>Sincronización y configuración</Text>

      {/* Driver profile summary card */}
      <View style={styles.profileCard}>
        <View style={styles.profileAvatar}>
          {driverName ? (
            <Text style={styles.profileAvatarText}>{getInitials(driverName)}</Text>
          ) : (
            <BrandLogo size={42} wordmark={false} />
          )}
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>{driverName ?? 'Sesión activa'}</Text>
          <Text style={styles.profileMeta}>
            {driverRole === 'ADMINISTRADOR' ? 'Administrador' : 'Repartidor'} · Datos en este dispositivo
          </Text>
        </View>
      </View>

      <ConnectivityBanner
        state={isSyncing ? 'SYNCING' : connectivity.state}
        lastError={syncError ?? connectivity.lastError}
        onRetry={() => {
          void handleManualSync();
        }}
      />

      {/* Diagnostic cards */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>ESTADO DE CONECTIVIDAD</Text>

        <View style={styles.diagnosticsGrid}>
          <View style={styles.diagnosticTile}>
            <Text style={styles.diagnosticLabel}>Red del dispositivo</Text>
            <View
              testID="sync-network-status"
              style={[
                styles.statusPill,
                {
                  backgroundColor: connectivity.hasNetwork
                    ? colors.successSoft
                    : colors.warningSoft
                }
              ]}
            >
              <Text
                style={[
                  styles.statusPillText,
                  { color: connectivity.hasNetwork ? colors.success : colors.warning }
                ]}
              >
                {connectivity.hasNetwork ? 'Conectada' : 'Sin conexión'}
              </Text>
            </View>
          </View>

          <View style={styles.diagnosticTile}>
            <Text style={styles.diagnosticLabel}>Servidor /api/health</Text>
            <View
              testID="sync-backend-status"
              style={[
                styles.statusPill,
                {
                  backgroundColor: connectivity.isBackendAvailable
                    ? colors.successSoft
                    : colors.dangerSoft
                }
              ]}
            >
              <Text
                style={[
                  styles.statusPillText,
                  { color: connectivity.isBackendAvailable ? colors.success : colors.danger }
                ]}
              >
                {connectivity.isBackendAvailable ? 'Disponible' : 'No disponible'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.syncMetaBlock}>
          <Text style={styles.statusLabel}>Última actualización</Text>
          <LastSyncBadge lastSyncAt={effectiveLastSyncAt} />
        </View>

        {connectivity.lastError ? (
          <View style={styles.lastErrorBox}>
            <Text style={styles.lastErrorLabel}>Último error registrado</Text>
            <Text style={styles.lastErrorText}>{connectivity.lastError}</Text>
          </View>
        ) : null}
      </View>

      {feedbackMessage ? (
        <View testID="sync-feedback-message" style={styles.successBox}>
          <Text style={styles.successText}>{feedbackMessage}</Text>
        </View>
      ) : null}

      {syncError ? (
        <View testID="sync-error-message" style={styles.errorBox}>
          <Text style={styles.errorText}>{syncError}</Text>
        </View>
      ) : null}

      {pendingOps.length > 0 ? (
        <View testID="sync-queue-tray" style={styles.card}>
          <Text style={styles.sectionTitle}>Cola de sincronización</Text>
          {pendingOps.map((op) => (
            <View key={op.clientOperationId} style={styles.queueItem}>
              <View style={styles.queueItemHead}>
                <Text style={styles.queueEntity}>Pedido: {op.entityId}</Text>
                <SyncStatusBadge
                  testID={`queue-op-badge-${op.clientOperationId}`}
                  state={resolveOperationVisualState(op.status)}
                />
              </View>
              {op.lastError ? (
                <Text style={styles.queueErrorText}>{op.lastError}</Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.actionsCard}>
        <Pressable
          testID="manual-sync-button"
          style={[styles.primaryButton, isSyncing && styles.disabledButton]}
          disabled={isSyncing || isLoggingOut}
          onPress={() => {
            void handleManualSync();
          }}
          accessibilityRole="button"
        >
          {isSyncing ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <View style={styles.buttonRow}>
              <SyncIcon size={16} color={colors.white} />
              <Text style={styles.primaryButtonText}>Actualizar ahora</Text>
            </View>
          )}
        </Pressable>

        <Pressable
          testID="secure-logout-button"
          style={[styles.dangerButton, isLoggingOut && styles.disabledButton]}
          disabled={isSyncing || isLoggingOut}
          onPress={() => {
            void handleLogout();
          }}
          accessibilityRole="button"
        >
          {isLoggingOut ? (
            <ActivityIndicator size="small" color={colors.danger} />
          ) : (
            <Text style={styles.dangerButtonText}>Cerrar sesión segura</Text>
          )}
        </Pressable>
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
    padding: spacing.xl,
    gap: spacing.md
  },
  screenTitle: {
    ...typography.h1,
    color: colors.ink
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.white,
    borderWidth: 0,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.md,
    ...shadows.sm
  },
  profileAvatar: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  profileAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.accent
  },
  profileInfo: {
    flex: 1,
    gap: 2
  },
  profileName: {
    ...typography.h3,
    color: colors.ink
  },
  profileMeta: {
    ...typography.caption,
    color: colors.steel
  },
  card: {
    backgroundColor: colors.white,
    borderWidth: 0,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.md,
    ...shadows.sm
  },
  sectionTitle: {
    ...typography.overline,
    color: colors.steel
  },
  diagnosticsGrid: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  diagnosticTile: {
    flex: 1,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: spacing.xs + 2,
    alignItems: 'flex-start'
  },
  diagnosticLabel: {
    ...typography.caption,
    color: colors.graphite,
    fontWeight: '600'
  },
  statusLabel: {
    ...typography.body,
    color: colors.graphite,
    fontWeight: '600'
  },
  statusPill: {
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: '700'
  },
  syncMetaBlock: {
    gap: 4,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.line
  },
  lastErrorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: 2
  },
  lastErrorLabel: {
    ...typography.overline,
    color: colors.danger
  },
  lastErrorText: {
    ...typography.caption,
    color: colors.danger
  },
  successBox: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.success,
    borderRadius: radii.md,
    padding: spacing.md
  },
  successText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: '600'
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    padding: spacing.md
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    fontWeight: '600'
  },
  actionsCard: {
    gap: spacing.sm
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    ...shadows.sm
  },
  primaryButtonText: {
    ...typography.h3,
    color: colors.white
  },
  dangerButton: {
    minHeight: 48,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg
  },
  dangerButtonText: {
    ...typography.h3,
    color: colors.danger
  },
  disabledButton: {
    opacity: 0.6
  },
  queueItem: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing.sm,
    gap: 4
  },
  queueItemHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  queueEntity: {
    ...typography.caption,
    color: colors.ink,
    fontWeight: '600',
    flex: 1
  },
  queueErrorText: {
    ...typography.caption,
    color: colors.danger
  }
});
