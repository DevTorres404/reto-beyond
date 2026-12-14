import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

export function BrandLogo({ size = 42, light = false, wordmark = true }: {
  size?: number;
  light?: boolean;
  wordmark?: boolean;
}) {
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel="RutaStock">
      <Image
        source={require('../../assets/brand/logo.png')}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
      {wordmark ? (
        <Text style={[styles.name, { color: light ? colors.white : colors.ink }]}>
          ruta<Text style={styles.heavy}>stock</Text><Text style={styles.dot}>.</Text>
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 25, letterSpacing: -1, fontWeight: '500' },
  heavy: { fontWeight: '800' },
  dot: { color: colors.accentBright, fontWeight: '900' }
});
