import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from './theme';

export interface EmptyOrErrorStateProps {
  title: string;
  description?: string;
  variant?: 'empty' | 'error';
  retryLabel?: string;
  onRetry?: () => void;
}

export function EmptyOrErrorState({
  title,
  description,
  variant = 'empty',
  retryLabel = 'Reintentar',
  onRetry
}: EmptyOrErrorStateProps) {
  const isError = variant === 'error';

  return (
    <View
      testID={`state-card-${variant}`}
      style={[
        styles.container,
        isError ? styles.errorContainer : styles.emptyContainer
      ]}
    >
      <Text style={[styles.title, isError ? styles.errorTitle : null]}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {onRetry ? (
        <Pressable
          testID="empty-or-error-retry-button"
          onPress={onRetry}
          style={styles.button}
          accessibilityRole="button"
        >
          <Text style={styles.buttonLabel}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm
  },
  emptyContainer: {
    backgroundColor: colors.mist,
    borderColor: colors.line
  },
  errorContainer: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger
  },
  title: {
    ...typography.h3,
    color: colors.ink,
    textAlign: 'center'
  },
  errorTitle: {
    color: colors.danger
  },
  description: {
    ...typography.body,
    color: colors.graphite,
    textAlign: 'center'
  },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    marginTop: spacing.xs,
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm
  },
  buttonLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.white
  }
});
