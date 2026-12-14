import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from './theme';

export interface AppIconProps {
  size?: number;
  color?: string;
}

export function MoreIcon({ size = 22, color = colors.ink }: AppIconProps) {
  return <View style={{ width: size, height: size, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: size / 7 }}>{[0, 1, 2].map((dot) => <View key={dot} style={{ width: size / 5, height: size / 5, borderRadius: size / 10, backgroundColor: color }} />)}</View>;
}

/**
 * Pure React Native geometric vector icons (zero native dependencies, zero font loading).
 * Built with crisp hairline primitives so every icon renders identically online and offline.
 */

export function TruckIcon({ size = 22, color = colors.white }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          left: 2 * s,
          top: 6 * s,
          width: 11.5 * s,
          height: 9.5 * s,
          borderWidth: 1.8 * s,
          borderColor: color,
          borderRadius: 2 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 13 * s,
          top: 9 * s,
          width: 8 * s,
          height: 6.5 * s,
          borderWidth: 1.8 * s,
          borderColor: color,
          borderTopRightRadius: 3.5 * s,
          borderBottomRightRadius: 2 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 4.8 * s,
          top: 15 * s,
          width: 4.6 * s,
          height: 4.6 * s,
          borderRadius: 99,
          borderWidth: 1.8 * s,
          borderColor: color,
          backgroundColor: 'transparent'
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 15 * s,
          top: 15 * s,
          width: 4.6 * s,
          height: 4.6 * s,
          borderRadius: 99,
          borderWidth: 1.8 * s,
          borderColor: color,
          backgroundColor: 'transparent'
        }}
      />
    </View>
  );
}

export function HomeIcon({ size = 20, color = colors.ink }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 4.5 * s,
          left: 5.5 * s,
          width: 13 * s,
          height: 13 * s,
          borderTopWidth: 2 * s,
          borderLeftWidth: 2 * s,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
          borderTopLeftRadius: 2 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 3.5 * s,
          left: 5.5 * s,
          width: 13 * s,
          height: 10.5 * s,
          borderLeftWidth: 2 * s,
          borderRightWidth: 2 * s,
          borderBottomWidth: 2 * s,
          borderColor: color,
          borderBottomLeftRadius: 2 * s,
          borderBottomRightRadius: 2 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 3.5 * s,
          left: 10 * s,
          width: 4 * s,
          height: 5.5 * s,
          borderTopWidth: 1.8 * s,
          borderLeftWidth: 1.8 * s,
          borderRightWidth: 1.8 * s,
          borderColor: color
        }}
      />
    </View>
  );
}

export function RouteIcon({ size = 20, color = colors.ink }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 3.5 * s,
          left: 4 * s,
          width: 5 * s,
          height: 5 * s,
          borderRadius: 99,
          backgroundColor: color
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 6 * s,
          left: 6 * s,
          width: 12 * s,
          height: 6 * s,
          borderLeftWidth: 2 * s,
          borderBottomWidth: 2 * s,
          borderColor: color,
          borderBottomLeftRadius: 4 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 10 * s,
          left: 6 * s,
          width: 12 * s,
          height: 7.5 * s,
          borderTopWidth: 2 * s,
          borderRightWidth: 2 * s,
          borderColor: color,
          borderTopRightRadius: 4 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 3 * s,
          right: 4 * s,
          width: 5 * s,
          height: 5 * s,
          borderRadius: 99,
          backgroundColor: color
        }}
      />
    </View>
  );
}

export function StoreIcon({ size = 20, color = colors.ink }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 4 * s,
          left: 3.5 * s,
          width: 17 * s,
          height: 5.5 * s,
          borderWidth: 1.9 * s,
          borderColor: color,
          borderTopLeftRadius: 3 * s,
          borderTopRightRadius: 3 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 9.5 * s,
          left: 5 * s,
          width: 14 * s,
          height: 10.5 * s,
          borderLeftWidth: 1.9 * s,
          borderRightWidth: 1.9 * s,
          borderBottomWidth: 1.9 * s,
          borderColor: color,
          borderBottomLeftRadius: 2 * s,
          borderBottomRightRadius: 2 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 4 * s,
          left: 9.8 * s,
          width: 4.4 * s,
          height: 6 * s,
          borderTopWidth: 1.8 * s,
          borderLeftWidth: 1.8 * s,
          borderRightWidth: 1.8 * s,
          borderColor: color
        }}
      />
    </View>
  );
}

export function OrdersIcon({ size = 20, color = colors.ink }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 3.5 * s,
          left: 5 * s,
          width: 14 * s,
          height: 17 * s,
          borderWidth: 1.9 * s,
          borderColor: color,
          borderRadius: 2.5 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 8.5 * s,
          left: 8.5 * s,
          width: 7 * s,
          height: 1.8 * s,
          backgroundColor: color,
          borderRadius: 1
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 12.5 * s,
          left: 8.5 * s,
          width: 7 * s,
          height: 1.8 * s,
          backgroundColor: color,
          borderRadius: 1
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 16.2 * s,
          left: 8.5 * s,
          width: 4.5 * s,
          height: 1.8 * s,
          backgroundColor: color,
          borderRadius: 1
        }}
      />
    </View>
  );
}

export function ProductsIcon({ size = 20, color = colors.ink }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 4.5 * s,
          left: 4 * s,
          width: 16 * s,
          height: 15 * s,
          borderWidth: 1.9 * s,
          borderColor: color,
          borderRadius: 3 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 9.5 * s,
          left: 4 * s,
          width: 16 * s,
          height: 1.8 * s,
          backgroundColor: color
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 9.5 * s,
          left: 11.1 * s,
          width: 1.8 * s,
          height: 10 * s,
          backgroundColor: color
        }}
      />
    </View>
  );
}

export function MapPinIcon({ size = 16, color = colors.accent }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 3 * s,
          left: 5.5 * s,
          width: 13 * s,
          height: 13 * s,
          borderRadius: 99,
          borderBottomRightRadius: 2 * s,
          borderWidth: 2 * s,
          borderColor: color,
          transform: [{ rotate: '45deg' }]
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 7.5 * s,
          left: 10 * s,
          width: 4 * s,
          height: 4 * s,
          borderRadius: 99,
          backgroundColor: color
        }}
      />
    </View>
  );
}

export function NavigationIcon({ size = 18, color = colors.accent }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 4.5 * s,
          left: 5 * s,
          width: 13 * s,
          height: 13 * s,
          borderTopWidth: 2.2 * s,
          borderRightWidth: 2.2 * s,
          borderColor: color,
          transform: [{ rotate: '15deg' }],
          borderTopRightRadius: 2 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 10.5 * s,
          left: 5 * s,
          width: 12 * s,
          height: 2 * s,
          backgroundColor: color,
          transform: [{ rotate: '-30deg' }]
        }}
      />
    </View>
  );
}

export function SyncIcon({ size = 16, color = colors.graphite }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 4 * s,
          left: 4 * s,
          width: 16 * s,
          height: 16 * s,
          borderRadius: 99,
          borderWidth: 2 * s,
          borderColor: color,
          borderRightColor: 'transparent',
          transform: [{ rotate: '-25deg' }]
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 4.5 * s,
          right: 4 * s,
          width: 5 * s,
          height: 5 * s,
          borderTopWidth: 2 * s,
          borderRightWidth: 2 * s,
          borderColor: color,
          transform: [{ rotate: '15deg' }]
        }}
      />
    </View>
  );
}

export function PhoneIcon({ size = 16, color = colors.ink }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 3.5 * s,
          left: 6.5 * s,
          width: 11 * s,
          height: 17 * s,
          borderWidth: 1.9 * s,
          borderColor: color,
          borderRadius: 3 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 5.5 * s,
          left: 10.7 * s,
          width: 2.6 * s,
          height: 2.6 * s,
          borderRadius: 99,
          backgroundColor: color
        }}
      />
    </View>
  );
}

export function CheckIcon({ size = 16, color = colors.success }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 7 * s,
          left: 5 * s,
          width: 13 * s,
          height: 7 * s,
          borderLeftWidth: 2.4 * s,
          borderBottomWidth: 2.4 * s,
          borderColor: color,
          transform: [{ rotate: '-45deg' }]
        }}
      />
    </View>
  );
}

export function ClockIcon({ size = 16, color = colors.warning }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 3.5 * s,
          left: 3.5 * s,
          width: 17 * s,
          height: 17 * s,
          borderRadius: 99,
          borderWidth: 1.9 * s,
          borderColor: color
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 7.5 * s,
          left: 11.1 * s,
          width: 1.8 * s,
          height: 5.5 * s,
          backgroundColor: color,
          borderRadius: 1
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 11.5 * s,
          left: 11.1 * s,
          width: 4.5 * s,
          height: 1.8 * s,
          backgroundColor: color,
          borderRadius: 1
        }}
      />
    </View>
  );
}

export function AlertIcon({ size = 16, color = colors.warning }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 3.5 * s,
          left: 3.5 * s,
          width: 17 * s,
          height: 17 * s,
          borderRadius: 99,
          borderWidth: 1.9 * s,
          borderColor: color
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 7.5 * s,
          left: 11 * s,
          width: 2 * s,
          height: 5.5 * s,
          backgroundColor: color,
          borderRadius: 1
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 6.5 * s,
          left: 11 * s,
          width: 2 * s,
          height: 2 * s,
          backgroundColor: color,
          borderRadius: 99
        }}
      />
    </View>
  );
}

export function WifiOffIcon({ size = 16, color = colors.graphite }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 5.5 * s,
          left: 4 * s,
          width: 16 * s,
          height: 11 * s,
          borderTopWidth: 2 * s,
          borderColor: color,
          borderTopLeftRadius: 10 * s,
          borderTopRightRadius: 10 * s
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 5 * s,
          left: 10.5 * s,
          width: 3 * s,
          height: 3 * s,
          borderRadius: 99,
          backgroundColor: color
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 11 * s,
          left: 2.5 * s,
          width: 19 * s,
          height: 2 * s,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
          borderRadius: 1
        }}
      />
    </View>
  );
}

export function SearchIcon({ size = 16, color = colors.steel }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 4 * s,
          left: 4 * s,
          width: 12 * s,
          height: 12 * s,
          borderRadius: 99,
          borderWidth: 2 * s,
          borderColor: color
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 4.5 * s,
          right: 3.5 * s,
          width: 6.5 * s,
          height: 2 * s,
          backgroundColor: color,
          borderRadius: 1,
          transform: [{ rotate: '45deg' }]
        }}
      />
    </View>
  );
}

export function ChevronRightIcon({ size = 16, color = colors.steel }: AppIconProps) {
  const s = size / 24;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          top: 7 * s,
          left: 7 * s,
          width: 8.5 * s,
          height: 8.5 * s,
          borderTopWidth: 2 * s,
          borderRightWidth: 2 * s,
          borderColor: color,
          transform: [{ rotate: '45deg' }]
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center'
  }
});
