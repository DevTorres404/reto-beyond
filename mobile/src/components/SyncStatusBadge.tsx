import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SyncOrigin } from '../repositories/types';
import type { PendingOperation, PendingOperationStatus } from '../sync/PendingOperationQueue';
import { colors, radii, spacing } from './theme';

export type SyncVisualState = 'PENDIENTE_NO_CONFIRMADA' | 'SINCRONIZADA' | 'CONFLICTO';

const SYNC_VISUAL_CONFIG: Record<
  SyncVisualState,
  { label: string; bg: string; text: string }
> = {
  PENDIENTE_NO_CONFIRMADA: {
    label: 'PENDIENTE (no confirmada)',
    bg: colors.warningSoft,
    text: colors.warning
  },
  SINCRONIZADA: {
    label: 'SINCRONIZADA',
    bg: colors.successSoft,
    text: colors.success
  },
  CONFLICTO: {
    label: 'CONFLICTO',
    bg: colors.dangerSoft,
    text: colors.danger
  }
};

export function resolveOperationVisualState(status: PendingOperationStatus): SyncVisualState {
  if (status === 'CONFLICTO') {
    return 'CONFLICTO';
  }
  if (status === 'SINCRONIZADA') {
    return 'SINCRONIZADA';
  }
  return 'PENDIENTE_NO_CONFIRMADA';
}

export function resolveOrderSyncVisualState(
  syncOrigin: SyncOrigin,
  operationsForOrder: readonly PendingOperation[]
): SyncVisualState {
  if (operationsForOrder.some((op) => op.status === 'CONFLICTO')) {
    return 'CONFLICTO';
  }
  if (
    syncOrigin === 'LOCAL_PENDING' ||
    operationsForOrder.some(
      (op) => op.status === 'PENDIENTE' || op.status === 'ENVIANDO' || op.status === 'ERROR'
    )
  ) {
    return 'PENDIENTE_NO_CONFIRMADA';
  }
  return 'SINCRONIZADA';
}

export interface SyncStatusBadgeProps {
  state: SyncVisualState;
  testID?: string;
}

export function SyncStatusBadge({ state, testID }: SyncStatusBadgeProps) {
  const config = SYNC_VISUAL_CONFIG[state];
  return (
    <View testID={testID} style={[styles.badge, { backgroundColor: config.bg }]}>
      <Text style={[styles.badgeText, { color: config.text }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700'
  }
});
