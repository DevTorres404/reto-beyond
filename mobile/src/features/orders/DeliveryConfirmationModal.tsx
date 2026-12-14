import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { colors, orderStatusLabels, radii, shadows, spacing, typography } from '../../components/theme';
import type { CreateDeliveryInput, DeliveryResult } from '../../repositories/types';

const DELIVERY_RESULTS: readonly DeliveryResult[] = [
  'ENTREGADO',
  'NO_ENTREGADO',
  'INCIDENCIA'
];

export interface DeliveryConfirmationModalProps {
  visible: boolean;
  orderId: string;
  orderNumber: string;
  onClose: () => void;
  onSubmit: (input: CreateDeliveryInput) => Promise<void>;
}

export function DeliveryConfirmationModal({
  visible,
  orderId,
  orderNumber,
  onClose,
  onSubmit
}: DeliveryConfirmationModalProps) {
  const [result, setResult] = useState<DeliveryResult>('ENTREGADO');
  const [recipientName, setRecipientName] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErrorMessage(null);

    const trimmedRecipient = recipientName.trim();
    const trimmedNotes = notes.trim();

    if (result === 'ENTREGADO' && trimmedRecipient.length === 0) {
      setErrorMessage('Ingresa el nombre de quien recibe el pedido.');
      return;
    }

    if (result !== 'ENTREGADO' && trimmedNotes.length === 0) {
      setErrorMessage('Ingresa observaciones para registrar el motivo.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        orderId,
        result,
        recipientName: trimmedRecipient.length > 0 ? trimmedRecipient : undefined,
        notes: trimmedNotes.length > 0 ? trimmedNotes : undefined
      });
      setRecipientName('');
      setNotes('');
      setResult('ENTREGADO');
      onClose();
    } catch (error) {
      const detail =
        error instanceof Error && error.message.trim().length > 0
          ? error.message
          : 'No se recibió respuesta del servidor.';
      setErrorMessage(
        `Se requiere confirmación del servidor. El pedido permanece PENDIENTE. (${detail})`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!visible) {
    return null;
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheet} keyboardShouldPersistTaps="handled">
          <View style={styles.handle} />
          <Text style={styles.overline}>REGISTRO DE ENTREGA</Text>
          <Text style={styles.title}>Confirmar entrega · {orderNumber}</Text>

          <View style={styles.resultRow}>
            {DELIVERY_RESULTS.map((option) => {
              const isSelected = result === option;
              return (
                <Pressable
                  key={option}
                  testID={`delivery-result-${option}`}
                  style={[styles.resultChip, isSelected && styles.resultChipSelected]}
                  onPress={() => setResult(option)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled: isSubmitting }}
                  disabled={isSubmitting}
                >
                  <Text
                    style={[
                      styles.resultChipText,
                      isSelected && styles.resultChipTextSelected
                    ]}
                  >
                    {orderStatusLabels[option]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              {result === 'ENTREGADO' ? 'Nombre del receptor *' : 'Nombre del receptor (opcional)'}
            </Text>
            <TextInput
              testID="delivery-recipient-input"
              style={styles.input}
              value={recipientName}
              onChangeText={setRecipientName}
              placeholder="Ej. María López"
              placeholderTextColor={colors.steel}
              editable={!isSubmitting}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              {result === 'ENTREGADO' ? 'Observaciones (opcional)' : 'Observaciones *'}
            </Text>
            <TextInput
              testID="delivery-notes-input"
              style={[styles.input, styles.notesInput]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Detalle de la entrega o incidencia"
              placeholderTextColor={colors.steel}
              multiline
              editable={!isSubmitting}
            />
          </View>

          {errorMessage ? (
            <View testID="delivery-error-banner" style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              testID="cancel-delivery-button"
              style={[styles.button, styles.secondaryButton]}
              onPress={onClose}
              disabled={isSubmitting}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryButtonText}>Cancelar</Text>
            </Pressable>

            <Pressable
              testID="submit-delivery-button"
              style={[styles.button, styles.primaryButton, isSubmitting && styles.disabledButton]}
              onPress={() => {
                void handleSubmit();
              }}
              disabled={isSubmitting}
              accessibilityRole="button"
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.primaryButtonText}>Confirmar entrega</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheetScroll: {
    maxHeight: '92%',
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 24, 31, 0.5)',
    justifyContent: 'flex-end'
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.md,
    ...shadows.sheet
  },
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.line,
    marginBottom: spacing.xs
  },
  overline: {
    ...typography.overline,
    color: colors.accent
  },
  title: {
    ...typography.h2,
    color: colors.ink
  },
  resultRow: {
    flexDirection: 'row',
    gap: spacing.xs
  },
  resultChip: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.mist,
    alignItems: 'center'
  },
  resultChipSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent
  },
  resultChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.graphite
  },
  resultChipTextSelected: {
    color: colors.white
  },
  field: {
    gap: 4
  },
  label: {
    ...typography.caption,
    color: colors.graphite,
    fontWeight: '600'
  },
  input: {
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.mist,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.ink,
    fontSize: 15
  },
  notesInput: {
    minHeight: 72,
    textAlignVertical: 'top'
  },
  errorBanner: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    padding: spacing.md
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    fontWeight: '600'
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  button: {
    flex: 1,
    minHeight: 46,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md
  },
  primaryButton: {
    backgroundColor: colors.accent
  },
  secondaryButton: {
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line
  },
  disabledButton: {
    opacity: 0.6
  },
  primaryButtonText: {
    ...typography.h3,
    color: colors.white
  },
  secondaryButtonText: {
    ...typography.h3,
    color: colors.graphite
  }
});
