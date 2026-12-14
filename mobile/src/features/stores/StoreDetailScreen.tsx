import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { MapPinIcon, NavigationIcon, PhoneIcon } from '../../components/AppIcons';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import { openStoreInGoogleMaps } from '../../components/googleMapsLink';
import {
  colors,
  getInitials,
  getOrderStatusStyle,
  radii,
  shadows,
  spacing,
  typography
} from '../../components/theme';
import type { StoreDetailView } from '../../use-cases/stores/GetStoreDetailUseCase';

export interface StoreDetailScreenProps {
  userId: string;
  storeId: string;
  loadStoreDetail: (userId: string, storeId: string) => Promise<StoreDetailView | null>;
  onOpenOrder: (orderId: string) => void;
}

export function StoreDetailScreen({
  userId,
  storeId,
  loadStoreDetail,
  onOpenOrder
}: StoreDetailScreenProps) {
  const [detail, setDetail] = useState<StoreDetailView | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchDetail = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await loadStoreDetail(userId, storeId);
      setDetail(result);
    } catch {
      setErrorMessage('No se pudo cargar el detalle de la tienda desde SQLite.');
    } finally {
      setIsLoading(false);
    }
  }, [loadStoreDetail, storeId, userId]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="small" color={colors.accent} />
        <Text style={styles.loadingText}>Cargando detalle de tienda...</Text>
      </View>
    );
  }

  if (errorMessage) {
    return (
      <View style={styles.padded}>
        <EmptyOrErrorState
          variant="error"
          title="Error al cargar tienda"
          description={errorMessage}
          onRetry={() => {
            void fetchDetail();
          }}
        />
      </View>
    );
  }

  if (!detail) {
    return (
      <View style={styles.padded}>
        <EmptyOrErrorState
          title="Tienda no encontrada"
          description="No se encontró esta tienda en la base local."
        />
      </View>
    );
  }

  const { store, orders } = detail;
  const sanitizedPhone = store.contactPhone.replace(/[^\d+]/g, '');

  const handleCallContact = async () => {
    if (!sanitizedPhone) {
      return;
    }
    const telUrl = `tel:${sanitizedPhone}`;
    try {
      const supported = await Linking.canOpenURL(telUrl);
      if (supported) {
        await Linking.openURL(telUrl);
      }
    } catch {
      // Gracefully ignore when device/emulator has no dialer handler
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(store.name)}</Text>
          </View>
          <View style={styles.headerText}>
            <Text style={styles.overline}>{store.code}</Text>
            <Text style={styles.title}>{store.name}</Text>
            <Text style={styles.meta}>Zona: {store.zone} · Estado: {store.status}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.infoBlock}>
          <Text style={styles.label}>DIRECCIÓN</Text>
          <View style={styles.inlineRow}>
            <MapPinIcon size={15} color={colors.accent} />
            <Text style={styles.value}>{store.address}</Text>
          </View>
          {store.reference ? (
            <Text style={styles.reference}>{store.reference}</Text>
          ) : null}
          <Pressable
            testID="store-detail-open-maps"
            style={styles.mapsButton}
            onPress={() => {
              void openStoreInGoogleMaps(store.name, store.address);
            }}
            accessibilityRole="button"
          >
            <NavigationIcon size={15} color={colors.ink} />
            <Text style={styles.mapsButtonText}>Abrir en Google Maps</Text>
          </Pressable>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.label}>CONTACTO</Text>
          <Text style={styles.value}>{store.contactName}</Text>
          <View style={styles.contactRow}>
            <View style={styles.inlineRow}>
              <PhoneIcon size={14} color={colors.steel} />
              <Text style={styles.value}>{store.contactPhone}</Text>
            </View>
            {sanitizedPhone ? (
              <Pressable
                testID="store-call-button"
                style={styles.callButton}
                onPress={() => {
                  void handleCallContact();
                }}
                accessibilityRole="button"
              >
                <PhoneIcon size={13} color={colors.white} />
                <Text style={styles.callButtonText}>Llamar</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>PEDIDOS ASOCIADOS ({orders.length})</Text>
        {orders.length === 0 ? (
          <EmptyOrErrorState
            title="Sin pedidos asociados"
            description="Esta tienda no tiene pedidos asignados localmente."
          />
        ) : (
          orders.map((order) => {
            const badgeStyle = getOrderStatusStyle(order.status);
            return (
              <Pressable
                key={order.id}
                testID={`store-order-${order.id}`}
                style={styles.orderCard}
                onPress={() => onOpenOrder(order.id)}
                accessibilityRole="button"
              >
                <View style={styles.orderHead}>
                  <Text style={styles.orderNumber}>{order.orderNumber}</Text>
                  <View style={[styles.badge, { backgroundColor: badgeStyle.bg }]}>
                    <Text style={[styles.badgeText, { color: badgeStyle.text }]}>
                      {order.status}
                    </Text>
                  </View>
                </View>
                <Text style={styles.orderMeta}>
                  Fecha: {order.scheduledDate} · Total: ${order.totalAmount.toFixed(2)}
                </Text>
              </Pressable>
            );
          })
        )}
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
  card: {
    backgroundColor: colors.white,
    borderWidth: 0,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.sm,
    ...shadows.sm
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.accent
  },
  headerText: {
    flex: 1,
    gap: 2
  },
  overline: {
    ...typography.overline,
    color: colors.accent
  },
  title: {
    ...typography.h1,
    color: colors.ink
  },
  meta: {
    ...typography.caption,
    color: colors.steel
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: spacing.xs
  },
  infoBlock: {
    gap: 4
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: 2
  },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 7
  },
  callButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white
  },
  label: {
    ...typography.overline,
    color: colors.steel
  },
  value: {
    ...typography.body,
    color: colors.ink,
    flexShrink: 1
  },
  reference: {
    ...typography.caption,
    color: colors.graphite
  },
  mapsButton: {
    marginTop: spacing.xs,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.mist,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md
  },
  mapsButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink
  },
  section: {
    gap: spacing.sm
  },
  sectionTitle: {
    ...typography.overline,
    color: colors.steel
  },
  orderCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: 4,
    ...shadows.sm
  },
  orderHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  orderNumber: {
    ...typography.h3,
    color: colors.ink
  },
  badge: {
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700'
  },
  orderMeta: {
    ...typography.caption,
    color: colors.graphite
  }
});
