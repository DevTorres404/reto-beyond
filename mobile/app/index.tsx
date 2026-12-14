import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { TruckIcon } from '../src/components/AppIcons';
import { colors, radii, shadows, spacing, typography } from '../src/components/theme';

export default function IndexScreen() {
  return (
    <View style={styles.root} testID="cold-boot-splash">
      <View style={styles.brandMark}>
        <TruckIcon size={30} color={colors.white} />
      </View>
      <Text style={styles.title}>RutaStock</Text>
      <Text style={styles.subtitle}>Cargando datos locales...</Text>
      <ActivityIndicator
        testID="cold-boot-indicator"
        size="small"
        color={colors.accent}
        style={styles.spinner}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm
  },
  brandMark: {
    width: 64,
    height: 64,
    borderRadius: radii.lg,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
    ...shadows.md
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.6
  },
  subtitle: {
    ...typography.body,
    color: colors.steel
  },
  spinner: {
    marginTop: spacing.sm
  }
});
