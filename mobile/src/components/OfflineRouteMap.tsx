import React, { useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View
} from 'react-native';
import type { RouteStopRecord, RouteWithStops } from '../repositories/types';
import { MapPinIcon, NavigationIcon, WifiOffIcon } from './AppIcons';
import { formatSyncTimestamp } from './LastSyncBadge';
import { colors, radii, shadows, spacing, typography } from './theme';

export interface OfflineRouteMapProps {
  route: RouteWithStops;
  selectedStopId?: string | null;
  onSelectStop?: (stop: RouteStopRecord) => void;
  onOpenStore: (storeId: string) => void;
  onOpenOrder: (orderId: string) => void;
  lastSyncAt?: string | null;
  isOffline?: boolean;
  /**
   * When rendered alongside the full stop list in RouteScreen, prefixes the sheet
   * store title with the stop number so exact-text queries for list cards stay unique.
   */
  embedMode?: boolean;
}

interface NormalizedPoint {
  x: number;
  y: number;
}

const DEFAULT_CANVAS_WIDTH = 340;
const CANVAS_HEIGHT = 286;

const COURIER_ORIGIN: NormalizedPoint = { x: 0.13, y: 0.85 };

const ROAD_WAYPOINTS: readonly NormalizedPoint[] = [
  { x: 0.24, y: 0.72 },
  { x: 0.44, y: 0.57 },
  { x: 0.66, y: 0.44 },
  { x: 0.82, y: 0.31 },
  { x: 0.34, y: 0.36 },
  { x: 0.76, y: 0.68 },
  { x: 0.56, y: 0.78 },
  { x: 0.22, y: 0.48 }
];

function getStopPoint(index: number, total: number): NormalizedPoint {
  if (index < ROAD_WAYPOINTS.length) {
    return ROAD_WAYPOINTS[index];
  }
  const progress = total > 1 ? index / (total - 1) : 0.5;
  const x = 0.18 + ((index * 0.23) % 0.66);
  const y = Math.max(0.28, Math.min(0.82, 0.78 - progress * 0.46));
  return { x, y };
}

function getPinVariant(
  stop: RouteStopRecord,
  isSelected: boolean
): 'done' | 'active' | 'warning' | 'pending' {
  if (
    stop.orderStatus === 'INCIDENCIA' ||
    stop.orderStatus === 'NO_ENTREGADO' ||
    stop.visitStatus === 'OMITIDA'
  ) {
    return 'warning';
  }
  if (stop.visitStatus === 'VISITADA' || stop.orderStatus === 'ENTREGADO') {
    return 'done';
  }
  if (isSelected) {
    return 'active';
  }
  return 'pending';
}

function getFriendlyStopBadge(stop: RouteStopRecord): {
  label: string;
  bg: string;
  text: string;
} {
  if (stop.orderStatus === 'INCIDENCIA') {
    return { label: 'Incidencia', bg: colors.dangerSoft, text: colors.danger };
  }
  if (stop.orderStatus === 'NO_ENTREGADO' || stop.visitStatus === 'OMITIDA') {
    return { label: 'Omitida', bg: colors.warningSoft, text: colors.warning };
  }
  if (stop.visitStatus === 'VISITADA' || stop.orderStatus === 'ENTREGADO') {
    return { label: 'Completada', bg: colors.successSoft, text: colors.success };
  }
  return { label: 'En curso', bg: colors.accentSoft, text: colors.accent };
}

interface DashedSegmentProps {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

function DashedRouteSegment({ fromX, fromY, toX, toY }: DashedSegmentProps) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const distance = Math.hypot(dx, dy);
  if (distance < 4) {
    return null;
  }

  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const midX = (fromX + toX) / 2;
  const midY = (fromY + toY) / 2;
  const dashCount = Math.max(2, Math.floor(distance / 11));

  return (
    <View
      pointerEvents="none"
      style={[
        styles.routeSegment,
        {
          width: distance,
          left: midX - distance / 2,
          top: midY - 2,
          transform: [{ rotate: `${angleDeg}deg` }]
        }
      ]}
    >
      {Array.from({ length: dashCount }).map((_, idx) => (
        <View key={idx} style={styles.routeDash} />
      ))}
    </View>
  );
}

export function OfflineRouteMap({
  route,
  selectedStopId,
  onSelectStop,
  onOpenStore,
  onOpenOrder,
  lastSyncAt = null,
  isOffline = false,
  embedMode = false
}: OfflineRouteMapProps) {
  const [canvasWidth, setCanvasWidth] = useState(DEFAULT_CANVAS_WIDTH);

  const orderedStops = useMemo(
    () => [...route.stops].sort((a, b) => a.stopOrder - b.stopOrder),
    [route.stops]
  );

  const nextPendingStop = useMemo(
    () => orderedStops.find((stop) => stop.visitStatus === 'PENDIENTE') ?? null,
    [orderedStops]
  );

  const defaultStopId = nextPendingStop?.id ?? orderedStops[0]?.id ?? null;
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(defaultStopId);

  const activeStopId = selectedStopId ?? internalSelectedId ?? defaultStopId;
  const selectedStop =
    orderedStops.find((stop) => stop.id === activeStopId) ??
    nextPendingStop ??
    orderedStops[0] ??
    null;

  const pendingStopsCount = orderedStops.filter((stop) => stop.visitStatus === 'PENDIENTE').length;

  const handleCanvasLayout = (event: LayoutChangeEvent) => {
    const measured = Math.round(event.nativeEvent.layout.width);
    if (measured > 0 && measured !== canvasWidth) {
      setCanvasWidth(measured);
    }
  };

  const handleSelectPin = (stop: RouteStopRecord) => {
    setInternalSelectedId(stop.id);
    onSelectStop?.(stop);
  };

  const projectedPoints = useMemo(() => {
    return orderedStops.map((stop, idx) => {
      const normalized = getStopPoint(idx, orderedStops.length);
      return {
        stop,
        x: Math.round(normalized.x * canvasWidth),
        y: Math.round(normalized.y * CANVAS_HEIGHT)
      };
    });
  }, [canvasWidth, orderedStops]);

  const originX = Math.round(COURIER_ORIGIN.x * canvasWidth);
  const originY = Math.round(COURIER_ORIGIN.y * CANVAS_HEIGHT);

  const districtLabel = `Sector ${route.code}`;
  const formattedSync = lastSyncAt ? formatSyncTimestamp(lastSyncAt) : 'Sin sincronización previa';

  return (
    <View testID="offline-route-map" style={styles.wrapper}>
      <View style={styles.mapCard} onLayout={handleCanvasLayout}>
        {/* Subtle coordinate grid */}
        {[0.2, 0.4, 0.6, 0.8].map((ratio) => (
          <View
            key={`h-${ratio}`}
            pointerEvents="none"
            style={[styles.gridLineH, { top: Math.round(ratio * CANVAS_HEIGHT) }]}
          />
        ))}
        {[0.2, 0.4, 0.6, 0.8].map((ratio) => (
          <View
            key={`v-${ratio}`}
            pointerEvents="none"
            style={[styles.gridLineV, { left: Math.round(ratio * canvasWidth) }]}
          />
        ))}

        {/* Stylized city blocks */}
        <View pointerEvents="none" style={[styles.cityBlock, { left: 14, top: 72, width: 76, height: 50 }]} />
        <View pointerEvents="none" style={[styles.cityBlock, { left: 108, top: 76, width: 82, height: 44 }]} />
        <View pointerEvents="none" style={[styles.cityBlock, { right: 16, top: 70, width: 88, height: 52 }]} />
        <View pointerEvents="none" style={[styles.cityBlock, { left: 18, top: 152, width: 64, height: 54 }]} />
        <View pointerEvents="none" style={[styles.cityBlock, { left: 120, top: 162, width: 74, height: 48 }]} />
        <View pointerEvents="none" style={[styles.cityBlock, { right: 18, top: 214, width: 84, height: 48 }]} />

        {/* Green park zones */}
        <View pointerEvents="none" style={[styles.parkZone, { right: 18, top: 138, width: 88, height: 60 }]} />
        <View pointerEvents="none" style={[styles.parkZone, { left: 96, top: 226, width: 64, height: 42 }]} />

        {/* Horizontal & vertical avenues */}
        <View pointerEvents="none" style={[styles.avenueH, { top: 130 }]} />
        <View pointerEvents="none" style={[styles.avenueH, { top: 214 }]} />
        <View pointerEvents="none" style={[styles.avenueV, { left: Math.round(canvasWidth * 0.3) }]} />
        <View pointerEvents="none" style={[styles.avenueV, { left: Math.round(canvasWidth * 0.68) }]} />

        {/* Centerlines */}
        <View pointerEvents="none" style={[styles.centerlineH, { top: 139 }]} />
        <View pointerEvents="none" style={[styles.centerlineH, { top: 223 }]} />

        {/* Muted district & street labels */}
        <Text pointerEvents="none" style={[styles.streetLabel, { left: 16, top: 122 }]}>
          Av. Principal
        </Text>
        <Text pointerEvents="none" style={[styles.streetLabel, { right: 24, top: 162 }]}>
          Parque Central
        </Text>
        <Text pointerEvents="none" style={[styles.streetLabel, { left: 16, bottom: 10 }]}>
          {districtLabel}
        </Text>

        {/* Dotted orange route polyline from courier origin through ordered stops */}
        {projectedPoints.length > 0 ? (
          <DashedRouteSegment
            fromX={originX}
            fromY={originY}
            toX={projectedPoints[0].x}
            toY={projectedPoints[0].y}
          />
        ) : null}
        {projectedPoints.slice(0, -1).map((pt, idx) => {
          const next = projectedPoints[idx + 1];
          return (
            <DashedRouteSegment
              key={`seg-${pt.stop.id}-${next.stop.id}`}
              fromX={pt.x}
              fromY={pt.y}
              toX={next.x}
              toY={next.y}
            />
          );
        })}

        {/* Courier origin marker */}
        <View
          pointerEvents="none"
          testID="map-courier-origin"
          style={[styles.originOuter, { left: originX - 9, top: originY - 9 }]}
        >
          <View style={styles.originInner} />
        </View>

        {/* Interactive numbered pins */}
        {projectedPoints.map(({ stop, x, y }) => {
          const isSelected = selectedStop?.id === stop.id;
          const variant = getPinVariant(stop, isSelected);
          const isActiveOrange = variant === 'active';
          const pinSize = isActiveOrange ? 32 : 28;

          return (
            <Pressable
              key={stop.id}
              testID={`map-pin-stop-${stop.stopOrder}`}
              accessibilityRole="button"
              accessibilityLabel={`Parada ${stop.stopOrder}: ${stop.storeName}`}
              onPress={() => handleSelectPin(stop)}
              style={[
                styles.pinTouchTarget,
                {
                  left: x - 24,
                  top: y - 24
                }
              ]}
            >
              {isSelected ? (
                <View
                  style={[
                    styles.pinHalo,
                    variant === 'done'
                      ? styles.pinHaloDone
                      : variant === 'warning'
                        ? styles.pinHaloWarning
                        : styles.pinHaloActive
                  ]}
                />
              ) : null}

              <View
                style={[
                  styles.pinCircle,
                  { width: pinSize, height: pinSize },
                  variant === 'done' && styles.pinDone,
                  variant === 'active' && styles.pinActive,
                  variant === 'warning' && styles.pinWarning,
                  variant === 'pending' && styles.pinPending
                ]}
              >
                <Text
                  style={[
                    styles.pinText,
                    variant === 'done' && styles.pinTextDone,
                    variant === 'active' && styles.pinTextActive,
                    variant === 'warning' && styles.pinTextWarning,
                    variant === 'pending' && styles.pinTextPending
                  ]}
                >
                  {stop.stopOrder}
                </Text>
              </View>
            </Pressable>
          );
        })}

        {/* Floating translucent map topbar */}
        <View style={styles.topbar}>
          <View style={styles.topbarIconBox}>
            <NavigationIcon size={16} color={colors.accent} />
          </View>
          <View style={styles.topbarTextWrap}>
            <Text style={styles.topbarTitle} numberOfLines={1}>
              {route.name}
            </Text>
            <Text style={styles.topbarMeta} numberOfLines={1}>
              {pendingStopsCount === 1
                ? '1 parada pendiente'
                : `${pendingStopsCount} paradas pendientes`}
            </Text>
          </View>
          <View
            style={[
              styles.topbarStatusPill,
              isOffline ? styles.topbarStatusOffline : styles.topbarStatusActive
            ]}
          >
            <View
              style={[
                styles.topbarStatusDot,
                { backgroundColor: isOffline ? colors.steel : colors.accent }
              ]}
            />
            <Text
              style={[
                styles.topbarStatusText,
                { color: isOffline ? colors.graphite : colors.ink }
              ]}
            >
              {isOffline ? 'Modo offline' : 'En ruta'}
            </Text>
          </View>
        </View>
      </View>

      {/* Interactive selected-stop bottom sheet */}
      {selectedStop ? (
        <View testID="offline-map-sheet" style={styles.sheet}>
          <View style={styles.sheetHandle} />

          <View style={styles.sheetHead}>
            <Text style={styles.sheetOverline}>
              {nextPendingStop?.id === selectedStop.id
                ? 'PRÓXIMA PARADA'
                : `PARADA #${selectedStop.stopOrder}`}
            </Text>
            {(() => {
              const badge = getFriendlyStopBadge(selectedStop);
              return (
                <View style={[styles.sheetBadge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.sheetBadgeText, { color: badge.text }]}>
                    {badge.label}
                  </Text>
                </View>
              );
            })()}
          </View>

          <Text testID="map-sheet-store-name" style={styles.sheetTitle}>
            {embedMode
              ? `Parada #${selectedStop.stopOrder} · ${selectedStop.storeName}`
              : selectedStop.storeName}
          </Text>

          <View style={styles.sheetAddressRow}>
            <MapPinIcon size={14} color={colors.accent} />
            <Text style={styles.sheetAddress} numberOfLines={2}>
              {selectedStop.storeAddress}
            </Text>
          </View>

          {selectedStop.orderNumber ? (
            <Text style={styles.sheetOrderMeta}>Pedido: {selectedStop.orderNumber}</Text>
          ) : null}

          <View style={styles.sheetActions}>
            <Pressable
              testID="map-sheet-store-button"
              style={styles.sheetSecondaryBtn}
              onPress={() => onOpenStore(selectedStop.storeId)}
              accessibilityRole="button"
            >
              <Text style={styles.sheetSecondaryBtnText}>Ver tienda</Text>
            </Pressable>

            {selectedStop.orderId ? (
              <Pressable
                testID="map-sheet-order-button"
                style={styles.sheetPrimaryBtn}
                onPress={() => onOpenOrder(selectedStop.orderId as string)}
                accessibilityRole="button"
              >
                <Text style={styles.sheetPrimaryBtnText}>Ver pedido</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.offlineNoteRow}>
            <WifiOffIcon size={13} color={colors.steel} />
            <Text testID="map-offline-note" style={styles.offlineNoteText} numberOfLines={1}>
              Mapa vectorial offline · Última sync: {formattedSync}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm
  },
  mapCard: {
    height: CANVAS_HEIGHT,
    backgroundColor: colors.mist,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.sm
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.line,
    opacity: 0.65
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: colors.line,
    opacity: 0.65
  },
  cityBlock: {
    position: 'absolute',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10
  },
  parkZone: {
    position: 'absolute',
    backgroundColor: colors.successSoft,
    borderRadius: 12
  },
  avenueH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 18,
    backgroundColor: colors.white
  },
  avenueV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 16,
    backgroundColor: colors.white
  },
  centerlineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    borderStyle: 'dashed',
    borderTopWidth: 1,
    borderColor: colors.line
  },
  streetLabel: {
    position: 'absolute',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.steel,
    textTransform: 'uppercase'
  },
  routeSegment: {
    position: 'absolute',
    height: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  routeDash: {
    width: 5,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent
  },
  originOuter: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.graphite,
    alignItems: 'center',
    justifyContent: 'center'
  },
  originInner: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.graphite
  },
  pinTouchTarget: {
    position: 'absolute',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pinHalo: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: radii.pill
  },
  pinHaloActive: {
    backgroundColor: colors.accentSoft
  },
  pinHaloDone: {
    backgroundColor: colors.successSoft
  },
  pinHaloWarning: {
    backgroundColor: colors.warningSoft
  },
  pinCircle: {
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm
  },
  pinDone: {
    backgroundColor: colors.successSoft,
    borderWidth: 2.5,
    borderColor: colors.success
  },
  pinActive: {
    backgroundColor: colors.accent,
    borderWidth: 2.5,
    borderColor: colors.white
  },
  pinWarning: {
    backgroundColor: colors.warningSoft,
    borderWidth: 2.5,
    borderColor: colors.warning
  },
  pinPending: {
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.graphite
  },
  pinText: {
    fontSize: 11,
    fontWeight: '800'
  },
  pinTextDone: {
    color: colors.success
  },
  pinTextActive: {
    color: colors.white
  },
  pinTextWarning: {
    color: colors.warning
  },
  pinTextPending: {
    color: colors.graphite
  },
  topbar: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    ...shadows.sm
  },
  topbarIconBox: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  topbarTextWrap: {
    flex: 1,
    gap: 1
  },
  topbarTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink
  },
  topbarMeta: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.steel
  },
  topbarStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  topbarStatusActive: {
    backgroundColor: colors.accentSoft
  },
  topbarStatusOffline: {
    backgroundColor: colors.mist
  },
  topbarStatusDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill
  },
  topbarStatusText: {
    fontSize: 10,
    fontWeight: '700'
  },
  sheet: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.xs + 2,
    ...shadows.md
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.line,
    marginBottom: 2
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  sheetOverline: {
    ...typography.overline,
    color: colors.steel
  },
  sheetBadge: {
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3
  },
  sheetBadgeText: {
    fontSize: 10,
    fontWeight: '700'
  },
  sheetTitle: {
    ...typography.h2,
    color: colors.ink
  },
  sheetAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  sheetAddress: {
    ...typography.caption,
    color: colors.graphite,
    flex: 1
  },
  sheetOrderMeta: {
    ...typography.caption,
    color: colors.steel,
    fontWeight: '600'
  },
  sheetActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  sheetSecondaryBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sheetSecondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.ink
  },
  sheetPrimaryBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sheetPrimaryBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.white
  },
  offlineNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line
  },
  offlineNoteText: {
    fontSize: 10.5,
    fontWeight: '500',
    color: colors.steel,
    flexShrink: 1
  }
});
