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
import {
  resolveOrderSyncVisualState,
  SyncStatusBadge
} from '../../components/SyncStatusBadge';
import { colors, radii, spacing, typography } from '../../components/theme';
import type { DeliverySubmissionResult } from '../../repositories/DeliveryRepository';
import type {
  CreateDeliveryInput,
  DeliveryConfirmedResponseDto,
  OrderDetail,
  OrderStatus
} from '../../repositories/types';
import type { ConnectivityState } from '../../sync/ConnectivityAndSyncManager';
import type { PendingOperation } from '../../sync/PendingOperationQueue';
import { DeliveryConfirmationModal } from './DeliveryConfirmationModal';

const ORDER_STATUS_COLORS: Record<OrderStatus, { bg: string; text: string }> = {
  PENDIENTE: { bg: colors.accentSoft, text: colors.accent },
  ENTREGADO: { bg: colors.successSoft, text: colors.success },
  NO_ENTREGADO: { bg: colors.warningSoft, text: colors.warning },
  INCIDENCIA: { bg: colors.dangerSoft, text: colors.danger }
};

export interface OrderDetailScreenProps {
  userId: string;
  orderId: string;
  connectivityState: ConnectivityState;
  loadOrderDetail: (userId: string, orderId: string) => Promise<OrderDetail | null>;
  confirmDelivery: (
    userId: string,
    input: CreateDeliveryInput
  ) => Promise<DeliveryConfirmedResponseDto | DeliverySubmissionResult>;
  listPendingOperations?: (userId: string) => Promise<PendingOperation[]>;
  enableOfflineWriteQueue?: boolean;
}

export function OrderDetailScreen({
  userId,
  orderId,
  connectivityState,
  loadOrderDetail,
  confirmDelivery,
  listPendingOperations,
  enableOfflineWriteQueue = false
}: OrderDetailScreenProps) {
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [orderOps, setOrderOps] = useState<PendingOperation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const isOfflineOrUnavailable =
    connectivityState === 'OFFLINE' || connectivityState === 'BACKEND_UNAVAILABLE';
  const isDeliveryBlocked = isOfflineOrUnavailable && !enableOfflineWriteQueue;

  const fetchDetail = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [result, ops] = await Promise.all([
        loadOrderDetail(userId, orderId),
        listPendingOperations ? listPendingOperations(userId) : Promise.resolve([])
      ]);
      setDetail(result);
      setOrderOps(ops.filter((op) => op.entityId === orderId));
    } catch {
      setErrorMessage('No se pudo cargar el detalle del pedido desde SQLite.');
    } finally {
      setIsLoading(false);
    }
  }, [listPendingOperations, loadOrderDetail, orderId, userId]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  const handleConfirmDelivery = useCallback(
    async (input: CreateDeliveryInput) => {
      if (isDeliveryBlocked) {
        throw new Error('Se requiere confirmación del servidor.');
      }
      await confirmDelivery(userId, input);
      await fetchDetail();
    },
    [confirmDelivery, fetchDetail, isDeliveryBlocked, userId]
  );

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="small" color={colors.accent} />
        <Text style={styles.loadingText}>Cargando detalle del pedido...</Text>
      </View>
    );
  }

  if (errorMessage) {
    return (
      <View style={styles.padded}>
        <EmptyOrErrorState
          variant="error"
          title="Error al cargar pedido"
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
          title="Pedido no encontrado"
          description="No se encontró este pedido en la base local."
        />
      </View>
    );
  }

  const badgeStyle = ORDER_STATUS_COLORS[detail.status];
  const isPending = detail.status === 'PENDIENTE';
  const showSyncBadge = Boolean(listPendingOperations) || detail.syncOrigin === 'LOCAL_PENDING';
  const conflictOp = orderOps.find((op) => op.status === 'CONFLICTO') ?? null;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.orderNumber}>{detail.orderNumber}</Text>
            <View
              testID="order-status-badge"
              style={[styles.badge, { backgroundColor: badgeStyle.bg }]}
            >
              <Text style={[styles.badgeText, { color: badgeStyle.text }]}>
                {detail.status}
              </Text>
            </View>
          </View>
          {showSyncBadge ? (
            <SyncStatusBadge
              testID="order-detail-sync-badge"
              state={resolveOrderSyncVisualState(detail.syncOrigin, orderOps)}
            />
          ) : null}
          {conflictOp ? (
            <View testID="order-detail-conflict-box" style={styles.conflictBox}>
              <Text style={styles.conflictTitle}>CONFLICTO en cola de sincronización</Text>
              <Text style={styles.conflictDescription}>
                {conflictOp.lastError ?? 'El servidor rechazó la operación pendiente (HTTP 409).'}
              </Text>
            </View>
          ) : null}
          <Text style={styles.meta}>Fecha programada: {detail.scheduledDate}</Text>
          <Text style={styles.total}>Total: ${detail.totalAmount.toFixed(2)}</Text>
          {detail.notes ? <Text style={styles.notes}>Notas: {detail.notes}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>TIENDA DESTINO</Text>
          <Text style={styles.storeName}>{detail.store?.name ?? detail.storeName}</Text>
          {detail.store ? (
            <>
              <Text style={styles.bodyText}>{detail.store.address}</Text>
              <Text style={styles.meta}>
                Zona: {detail.store.zone} · Contacto: {detail.store.contactName} (
                {detail.store.contactPhone})
              </Text>
            </>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>LÍNEAS DEL PEDIDO ({detail.items.length})</Text>
          {detail.items.length === 0 ? (
            <EmptyOrErrorState
              title="Sin productos"
              description="Este pedido no tiene líneas registradas localmente."
            />
          ) : (
            detail.items.map((item) => (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemHead}>
                  <Text style={styles.itemName}>{item.productName}</Text>
                  <Text style={styles.itemSubtotal}>${item.lineSubtotal.toFixed(2)}</Text>
                </View>
                <Text style={styles.meta}>
                  SKU: {item.productSku} · {item.quantity} × ${item.unitPrice.toFixed(2)} (
                  {item.productUnit})
                </Text>
              </View>
            ))
          )}
        </View>

        {isPending ? (
          <View style={styles.section}>
            {isDeliveryBlocked ? (
              <View testID="delivery-blocked-banner" style={styles.blockedBanner}>
                <Text style={styles.blockedTitle}>Se requiere confirmación del servidor</Text>
                <Text style={styles.blockedDescription}>
                  {connectivityState === 'OFFLINE'
                    ? 'Sin conexión a Internet. No es posible confirmar entregas en modo offline; el pedido permanece PENDIENTE.'
                    : 'El servidor no está disponible en este momento. El pedido permanece PENDIENTE hasta confirmar con el backend.'}
                </Text>
              </View>
            ) : null}

            <Pressable
              testID="open-delivery-modal-button"
              style={[styles.confirmButton, isDeliveryBlocked && styles.confirmButtonDisabled]}
              disabled={isDeliveryBlocked}
              onPress={() => {
                if (!isDeliveryBlocked) {
                  setIsModalVisible(true);
                }
              }}
              accessibilityRole="button"
            >
              <Text style={styles.confirmButtonText}>Confirmar entrega</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <DeliveryConfirmationModal
        visible={isModalVisible && !isDeliveryBlocked}
        orderId={detail.id}
        orderNumber={detail.orderNumber}
        onClose={() => setIsModalVisible(false)}
        onSubmit={handleConfirmDelivery}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.mist
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md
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
    gap: 6
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  orderNumber: {
    ...typography.h1,
    color: colors.ink
  },
  badge: {
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700'
  },
  meta: {
    ...typography.caption,
    color: colors.steel
  },
  total: {
    ...typography.h2,
    color: colors.ink,
    marginTop: 2
  },
  notes: {
    ...typography.body,
    color: colors.graphite
  },
  section: {
    gap: spacing.sm
  },
  sectionTitle: {
    ...typography.overline,
    color: colors.steel
  },
  storeName: {
    ...typography.h3,
    color: colors.ink
  },
  bodyText: {
    ...typography.body,
    color: colors.graphite
  },
  itemCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4
  },
  itemHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  itemName: {
    ...typography.h3,
    color: colors.ink,
    flex: 1
  },
  itemSubtotal: {
    ...typography.h3,
    color: colors.ink
  },
  blockedBanner: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4
  },
  blockedTitle: {
    ...typography.h3,
    color: colors.warning
  },
  blockedDescription: {
    ...typography.caption,
    color: colors.graphite
  },
  confirmButton: {
    minHeight: 48,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg
  },
  confirmButtonDisabled: {
    backgroundColor: colors.steel,
    opacity: 0.55
  },
  confirmButtonText: {
    ...typography.h3,
    color: colors.white
  },
  conflictBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 2
  },
  conflictTitle: {
    ...typography.h3,
    color: colors.danger
  },
  conflictDescription: {
    ...typography.caption,
    color: colors.graphite
  }
});
