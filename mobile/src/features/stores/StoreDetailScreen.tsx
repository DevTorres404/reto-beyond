import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import { colors, radii, spacing, typography } from '../../components/theme';
import type { OrderStatus } from '../../repositories/types';
import type { StoreDetailView } from '../../use-cases/stores/GetStoreDetailUseCase';

export interface StoreDetailScreenProps {
  userId: string;
  storeId: string;
  loadStoreDetail: (userId: string, storeId: string) => Promise<StoreDetailView | null>;
  onOpenOrder: (orderId: string) => void;
}

const ORDER_STATUS_COLORS: Record<OrderStatus, { bg: string; text: string }> = {
  PENDIENTE: { bg: colors.accentSoft, text: colors.accent },
  ENTREGADO: { bg: colors.successSoft, text: colors.success },
  NO_ENTREGADO: { bg: colors.warningSoft, text: colors.warning },
  INCIDENCIA: { bg: colors.dangerSoft, text: colors.danger }
};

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

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.overline}>{store.code}</Text>
        <Text style={styles.title}>{store.name}</Text>
        <Text style={styles.meta}>Zona: {store.zone} · Estado: {store.status}</Text>

        <View style={styles.infoBlock}>
          <Text style={styles.label}>DIRECCIÓN</Text>
          <Text style={styles.value}>{store.address}</Text>
          {store.reference ? (
            <Text style={styles.reference}>{store.reference}</Text>
          ) : null}
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.label}>CONTACTO</Text>
          <Text style={styles.value}>{store.contactName}</Text>
          <Text style={styles.value}>{store.contactPhone}</Text>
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
            const badgeStyle = ORDER_STATUS_COLORS[order.status];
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
    padding: spacing.lg,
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
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm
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
  infoBlock: {
    marginTop: spacing.xs,
    gap: 2
  },
  label: {
    ...typography.overline,
    color: colors.steel
  },
  value: {
    ...typography.body,
    color: colors.ink
  },
  reference: {
    ...typography.caption,
    color: colors.graphite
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
    padding: spacing.md,
    gap: 4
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
    fontSize: 10,
    fontWeight: '700'
  },
  orderMeta: {
    ...typography.caption,
    color: colors.graphite
  }
});
