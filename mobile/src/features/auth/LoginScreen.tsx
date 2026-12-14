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
import { CheckIcon, MapPinIcon, WifiOffIcon } from '../../components/AppIcons';
import { BrandLogo } from '../../components/BrandLogo';
import { colors, radii, spacing, typography } from '../../components/theme';
import type { LoginRequestDto } from '../../repositories/types';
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
  const [showPassword, setShowPassword] = useState(false);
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
          <BrandLogo light />
          <View style={styles.heroRow}>
            <View style={styles.heroCopy}>
              <Text style={styles.eyebrow}>CADA PARADA CUENTA</Text>
              <Text style={styles.brandName}>Tu ruta.{ '\n' }Tu ritmo.</Text>
              <Text style={styles.brandTagline}>Todo listo para tu próxima entrega.</Text>
            </View>
            <View style={styles.routeArt} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={styles.routeLine} />
              <View style={styles.artOrigin}><CheckIcon size={20} color={colors.ink} /></View>
              <View style={styles.artDestination}><MapPinIcon size={25} color={colors.white} /></View>
              <View style={styles.artWaypoint} />
            </View>
          </View>
          <View style={styles.heroFoot}><View style={styles.heroDot} /><Text style={styles.heroFootText}>Tu información viaja contigo</Text></View>
        </View>

        <View style={styles.form}>
          <Text style={styles.formTitle}>Comienza tu jornada</Text>
          <Text style={styles.formSubtitle}>Ingresa con tu cuenta de repartidor.</Text>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Correo electrónico</Text>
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
              accessibilityLabel="Correo electrónico"
              editable={!isSubmitting}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Contraseña</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                testID="login-password-input"
                style={[styles.input, styles.passwordInput]}
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                }}
                placeholder="••••••••"
                placeholderTextColor={colors.steel}
                secureTextEntry={!showPassword}
                accessibilityLabel="Contraseña"
                editable={!isSubmitting}
              />
              <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} disabled={isSubmitting} onPress={() => setShowPassword((value) => !value)} style={styles.passwordToggle}>
                <Text style={styles.passwordToggleText}>{showPassword ? 'Ocultar' : 'Mostrar'}</Text>
              </Pressable>
            </View>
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
              <Text style={styles.submitText}>Iniciar sesión  →</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.footer}>
          <View style={styles.notice}>
            <View style={styles.noticeIcon}>
              <WifiOffIcon size={16} color={colors.accent} />
            </View>
            <View style={styles.noticeContent}>
              <Text style={styles.noticeTitle}>Conéctate para el primer ingreso</Text>
              <Text style={styles.noticeText}>
                Descargaremos tu ruta y pedidos para que puedas consultarlos después, incluso sin Internet.
              </Text>
            </View>
          </View>
          <Text style={styles.versionText}>RUTASTOCK / EN MOVIMIENTO</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroCopy: { flex: 1 },
  eyebrow: { ...typography.overline, color: colors.lime, marginBottom: spacing.md },
  heroFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.darkSurface },
  heroDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lime },
  heroFootText: { ...typography.caption, color: colors.onDark },
  routeArt: { width: 75, height: 156 },
  routeLine: { position: 'absolute', top: 23, right: 12, height: 115, width: 46, borderColor: colors.onDark, borderWidth: 2, borderLeftWidth: 0, borderTopRightRadius: 32, borderBottomRightRadius: 32 },
  artOrigin: { position: 'absolute', top: 0, left: 0, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-12deg' }] },
  artDestination: { position: 'absolute', bottom: 0, left: 0, width: 52, height: 52, borderRadius: 18, backgroundColor: colors.accentBright, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '10deg' }] },
  artWaypoint: { position: 'absolute', right: 5, top: 65, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.ink, borderWidth: 4, borderColor: colors.lime },
  formTitle: { ...typography.h2, color: colors.ink },
  formSubtitle: { ...typography.body, color: colors.steel, marginTop: -8, marginBottom: 4 },
  passwordWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: radii.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  passwordInput: { flex: 1, borderWidth: 0, minWidth: 0 },
  passwordToggle: { minWidth: 76, minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  passwordToggleText: { ...typography.caption, color: colors.accent, fontWeight: '600' },

  root: {
    flex: 1, backgroundColor: colors.mist
  },
  scrollContent: {
    flexGrow: 1, padding: spacing.xl, gap: spacing.xxl
  },
  brandBlock: {
    gap: spacing.xxl, padding: spacing.xxl, backgroundColor: colors.ink, borderRadius: 28, overflow: 'hidden'
  },
  brandName: {
    fontSize: 42, lineHeight: 46, fontWeight: '700', color: colors.white, letterSpacing: -1.5
  },
  brandTagline: {
    ...typography.caption, color: colors.onDark, marginTop: spacing.sm
  },
  form: {
    gap: spacing.lg, paddingHorizontal: spacing.xs
  },
  field: {
    gap: 6
  },
  fieldLabel: {
    ...typography.caption, fontWeight: '600', color: colors.ink
  },
  input: {
    minHeight: 56, borderRadius: radii.md, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, paddingHorizontal: spacing.lg, color: colors.ink, fontSize: 16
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
    marginTop: spacing.xs, minHeight: 56, borderRadius: radii.md, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', padding: spacing.lg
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
  footer: {
    gap: spacing.md
  },
  notice: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingHorizontal: spacing.sm
  },
  noticeIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  noticeContent: {
    flex: 1,
    gap: 3
  },
  noticeTitle: {
    ...typography.caption,
    color: colors.ink,
    fontWeight: '700'
  },
  noticeText: {
    ...typography.caption,
    color: colors.graphite
  },
  versionText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    textAlign: 'center',
    textTransform: 'uppercase',
    color: colors.steel
  }
});
