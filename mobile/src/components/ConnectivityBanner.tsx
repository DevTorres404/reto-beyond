import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ConnectivityState } from '../sync/ConnectivityAndSyncManager';
import { AlertIcon, WifiOffIcon } from './AppIcons';
import { colors, radii, spacing, typography } from './theme';

export interface ConnectivityBannerProps {
  state: ConnectivityState;
  lastError?: string | null;
  onRetry?: () => void;
}

interface BannerVisualConfig {
  label: string;
  description: string;
  backgroundColor: string;
  borderColor: string;
  dotColor: string;
  textColor: string;
}

const STATE_CONFIG: Record<ConnectivityState, BannerVisualConfig> = {
  ONLINE: {
    label: 'Online',
    description: 'Conectado con el servidor.',
    backgroundColor: colors.successSoft,
    borderColor: '#b7e4d2',
    dotColor: colors.success,
    textColor: colors.success
  },
  OFFLINE: {
    label: 'Offline',
    description: 'Sin conexión a Internet. Consultando datos locales.',
    backgroundColor: colors.mist,
    borderColor: colors.line,
    dotColor: colors.steel,
    textColor: colors.graphite
  },
  BACKEND_UNAVAILABLE: {
    label: 'Backend no disponible',
    description: 'Hay conexión a Internet, pero el servidor no responde. Operando en modo local.',
    backgroundColor: colors.warningSoft,
    borderColor: colors.warning,
    dotColor: colors.warning,
    textColor: colors.warning
  },
  SYNCING: {
    label: 'Sincronizando',
    description: 'Actualizando datos en segundo plano...',
    backgroundColor: colors.infoSoft,
    borderColor: colors.info,
    dotColor: colors.info,
    textColor: colors.info
  },
  SYNC_ERROR: {
    label: 'Error de sincronización',
    description: 'No se pudo completar la sincronización. Se conservaron los datos previos.',
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
    dotColor: colors.danger,
    textColor: colors.danger
  }
};

export function ConnectivityBanner({
  state,
  lastError,
  onRetry
}: ConnectivityBannerProps) {
  const config = STATE_CONFIG[state];
  const description =
    state === 'SYNC_ERROR' && lastError && lastError.trim().length > 0
      ? lastError
      : config.description;

  if (state === 'ONLINE') {
    return (
      <View
        testID={`connectivity-banner-${state}`}
        style={[
          styles.compactContainer,
          {
            backgroundColor: config.backgroundColor,
            borderColor: config.borderColor
          }
        ]}
        accessibilityRole="summary"
      >
        <View style={styles.compactRow}>
          <View style={[styles.dot, { backgroundColor: config.dotColor }]} />
          <Text style={[styles.label, { color: config.textColor }]}>{config.label}</Text>
          <Text style={styles.compactSeparator}>·</Text>
          <Text style={styles.compactDescription} numberOfLines={1}>
            {description}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      testID={`connectivity-banner-${state}`}
      style={[
        styles.container,
        {
          backgroundColor: config.backgroundColor,
          borderColor: config.borderColor
        }
      ]}
      accessibilityRole="summary"
    >
      <View style={styles.row}>
        <View style={styles.content}>
          <View style={styles.titleRow}>
            {state === 'SYNCING' ? (
              <ActivityIndicator
                testID="connectivity-syncing-indicator"
                size="small"
                color={config.dotColor}
              />
            ) : state === 'OFFLINE' ? (
              <WifiOffIcon size={14} color={config.textColor} />
            ) : (
              <AlertIcon size={14} color={config.textColor} />
            )}
            <Text style={[styles.label, { color: config.textColor }]}>{config.label}</Text>
          </View>
          <Text style={styles.description}>{description}</Text>
        </View>

        {state === 'SYNC_ERROR' && onRetry ? (
          <Pressable
            testID="connectivity-retry-button"
            onPress={onRetry}
            style={styles.retryButton}
            accessibilityRole="button"
          >
            <Text style={styles.retryLabel}>Reintentar</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  compactContainer: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  compactSeparator: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success
  },
  compactDescription: {
    ...typography.caption,
    color: colors.graphite,
    flex: 1
  },
  container: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  content: {
    flex: 1,
    gap: 2
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill
  },
  label: {
    fontSize: 12,
    fontWeight: '700'
  },
  description: {
    ...typography.caption,
    color: colors.graphite
  },
  retryButton: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 6
  },
  retryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger
  }
});
