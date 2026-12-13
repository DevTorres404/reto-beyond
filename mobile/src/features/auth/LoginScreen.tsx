import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import type { LoginRequestDto } from '../../repositories/types';
import { colors, radii, spacing, typography } from '../../components/theme';
import { classifyLoginError, type LoginErrorKind } from '../../use-cases/auth/LoginAndBootstrapUseCase';

export interface LoginScreenProps {
  onLogin: (credentials: LoginRequestDto) => Promise<unknown>;
  initialError?: string | null;
  onClearInitialError?: () => void;
}

const ERROR_MESSAGES: Record<LoginErrorKind, string> = {
  INVALID_CREDENTIALS: 'Credenciales inválidas. Verifica tu correo y contraseña.',
  OFFLINE: 'Sin conexión a Internet. Conéctate a una red para iniciar sesión.',
  BACKEND_UNAVAILABLE: 'El servidor no está disponible en este momento. Intenta nuevamente.',
  UNKNOWN: 'No se pudo iniciar sesión. Intenta nuevamente.'
};

export function LoginScreen({
  onLogin,
  initialError = null,
  onClearInitialError
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  const displayedError = errorMessage ?? initialError;

  const handleSubmit = async () => {
    if (isSubmitting) {
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Ingresa tu correo electrónico y contraseña.');
      return;
    }

    setErrorMessage(null);
    onClearInitialError?.();
    setIsSubmitting(true);

    try {
      await onLogin({ email: trimmedEmail, password });
    } catch (error) {
      const kind = classifyLoginError(error);
      setErrorMessage(ERROR_MESSAGES[kind]);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBlock}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>RS</Text>
          </View>
          <Text style={styles.brandName}>RutaStock</Text>
          <Text style={styles.brandTagline}>
            Gestión de entregas en ruta con respaldo local offline-first.
          </Text>
        </View>

        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>CORREO ELECTRÓNICO</Text>
            <TextInput
              testID="login-email-input"
              style={styles.input}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (errorMessage) {
                  setErrorMessage(null);
                }
              }}
              placeholder="repartidor@rutastock.local"
              placeholderTextColor={colors.steel}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              editable={!isSubmitting}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>CONTRASEÑA</Text>
            <TextInput
              testID="login-password-input"
              style={styles.input}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (errorMessage) {
                  setErrorMessage(null);
                }
              }}
              placeholder="••••••••"
              placeholderTextColor={colors.steel}
              secureTextEntry
              editable={!isSubmitting}
            />
          </View>

          {displayedError ? (
            <View testID="login-error-banner" style={styles.errorBox}>
              <Text style={styles.errorText}>{displayedError}</Text>
            </View>
          ) : null}

          <Pressable
            testID="login-submit-button"
            onPress={() => {
              void handleSubmit();
            }}
            disabled={isSubmitting}
            style={[styles.submitButton, isSubmitting ? styles.submitButtonDisabled : null]}
            accessibilityRole="button"
          >
            {isSubmitting ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator
                  testID="login-loading-indicator"
                  size="small"
                  color={colors.white}
                />
                <Text style={styles.submitText}>Iniciando sesión...</Text>
              </View>
            ) : (
              <Text style={styles.submitText}>Iniciar sesión</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Sincronización inicial requerida</Text>
          <Text style={styles.noticeText}>
            El primer ingreso requiere conexión con el servidor para descargar tu ruta, tiendas,
            pedidos y catálogo en la base local SQLite.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    justifyContent: 'space-between',
    gap: spacing.xl
  },
  brandBlock: {
    gap: spacing.xs,
    paddingTop: spacing.md
  },
  brandMark: {
    width: 54,
    height: 54,
    borderRadius: radii.lg,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm
  },
  brandMarkText: {
    color: colors.white,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5
  },
  brandName: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.6
  },
  brandTagline: {
    ...typography.body,
    color: colors.steel
  },
  form: {
    gap: spacing.md
  },
  field: {
    gap: 6
  },
  fieldLabel: {
    ...typography.overline,
    color: colors.steel
  },
  input: {
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
    color: colors.ink,
    fontSize: 13
  },
  errorBox: {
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
  submitButton: {
    marginTop: spacing.xs,
    minHeight: 46,
    borderRadius: radii.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg
  },
  submitButtonDisabled: {
    opacity: 0.75
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  submitText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white
  },
  notice: {
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 4
  },
  noticeTitle: {
    ...typography.caption,
    color: colors.ink,
    fontWeight: '700'
  },
  noticeText: {
    ...typography.caption,
    color: colors.graphite
  }
});
