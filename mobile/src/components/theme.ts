import { Platform, type ViewStyle } from 'react-native';
import type { OrderStatus, VisitStatus } from '../repositories/types';

/**
 * Shared visual tokens derived from mockup/styles.css for RutaStock mobile screens.
 */
export const colors = {
  ink: '#14181f',
  graphite: '#3a3f49',
  steel: '#6b7280',
  mist: '#f4f5f7',
  line: '#e5e7eb',
  white: '#ffffff',

  accent: '#f2683c',
  accentSoft: '#feede7',

  success: '#12805c',
  successSoft: '#e7f5ef',

  warning: '#b45309',
  warningSoft: '#fef3c7',

  danger: '#b91c1c',
  dangerSoft: '#fee2e2',

  info: '#1d4ed8',
  infoSoft: '#dbeafe'
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24
} as const;

export const typography = {
  h1: {
    fontSize: 21,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
    lineHeight: 26
  },
  h2: {
    fontSize: 17,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
    lineHeight: 22
  },
  h3: {
    fontSize: 14,
    fontWeight: '600' as const,
    lineHeight: 19
  },
  body: {
    fontSize: 13,
    fontWeight: '400' as const,
    lineHeight: 19
  },
  caption: {
    fontSize: 11.5,
    fontWeight: '500' as const,
    lineHeight: 16
  },
  overline: {
    fontSize: 10,
    fontWeight: '700' as const,
    letterSpacing: 0.8
  }
} as const;

export const shadows: Record<'sm' | 'md' | 'sheet', ViewStyle> = {
  sm: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#101828',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.06,
      shadowRadius: 8
    },
    android: {
      elevation: 2
    },
    default: {
      shadowColor: '#101828',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.06,
      shadowRadius: 8
    }
  }) ?? {},
  md: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#101828',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 18
    },
    android: {
      elevation: 4
    },
    default: {
      shadowColor: '#101828',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 18
    }
  }) ?? {},
  sheet: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#101828',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.08,
      shadowRadius: 14
    },
    android: {
      elevation: 6
    },
    default: {
      shadowColor: '#101828',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.08,
      shadowRadius: 14
    }
  }) ?? {}
};

export interface StatusBadgeStyle {
  bg: string;
  text: string;
  border: string;
}

export const ORDER_STATUS_BADGE_STYLES: Record<OrderStatus, StatusBadgeStyle> = {
  PENDIENTE: { bg: colors.accentSoft, text: colors.accent, border: '#f8b9a3' },
  ENTREGADO: { bg: colors.successSoft, text: colors.success, border: '#9fd8c2' },
  NO_ENTREGADO: { bg: colors.warningSoft, text: colors.warning, border: '#f6d186' },
  INCIDENCIA: { bg: colors.dangerSoft, text: colors.danger, border: '#f5b4b4' }
};

export const VISIT_STATUS_BADGE_STYLES: Record<VisitStatus, StatusBadgeStyle> = {
  PENDIENTE: { bg: colors.accentSoft, text: colors.accent, border: '#f8b9a3' },
  VISITADA: { bg: colors.successSoft, text: colors.success, border: '#9fd8c2' },
  OMITIDA: { bg: colors.warningSoft, text: colors.warning, border: '#f6d186' }
};

export function getOrderStatusStyle(status: OrderStatus): StatusBadgeStyle {
  return ORDER_STATUS_BADGE_STYLES[status];
}

export function getVisitStatusStyle(status: VisitStatus): StatusBadgeStyle {
  return VISIT_STATUS_BADGE_STYLES[status];
}

export function getInitials(label: string): string {
  const tokens = label
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);
  if (tokens.length === 0) {
    return 'RS';
  }
  if (tokens.length === 1) {
    return tokens[0].slice(0, 2).toUpperCase();
  }
  return `${tokens[0][0]}${tokens[1][0]}`.toUpperCase();
}
