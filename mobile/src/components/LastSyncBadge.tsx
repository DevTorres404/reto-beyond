import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from './theme';

export interface LastSyncBadgeProps {
  lastSyncAt: string | null;
}

export function formatSyncTimestamp(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp;
  }

  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  const hours = String(parsed.getHours()).padStart(2, '0');
  const minutes = String(parsed.getMinutes()).padStart(2, '0');

  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

export function LastSyncBadge({ lastSyncAt }: LastSyncBadgeProps) {
  const text = lastSyncAt
    ? `Última actualización: ${formatSyncTimestamp(lastSyncAt)}`
    : 'Sin sincronización previa';

  return (
    <View testID="last-sync-badge" style={styles.pill}>
      <View
        style={[
          styles.dot,
          { backgroundColor: lastSyncAt ? colors.success : colors.steel }
        ]}
      />
      <Text style={styles.text} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    flexShrink: 1
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill
  },
  text: {
    ...typography.caption,
    color: colors.graphite,
    fontWeight: '600',
    flexShrink: 1
  }
});
