import { Platform, type ViewStyle } from 'react-native';
import type { OrderStatus, VisitStatus } from '../repositories/types';

/**
 * Shared visual tokens derived from mockup/styles.css for RutaStock mobile screens.
 */
export const colors = {
  ink: '#192824',
  graphite: '#43534d',
  steel: '#6c7771',
  mist: '#f6f5f1',
  line: '#e7e9e2',
  white: '#ffffff',

  accent: '#c94320',
  accentBright: '#ea5429',
  accentSoft: '#fff0e8',
  darkSurface: '#243b32',
  onDark: '#c3d2c8',
  lime: '#d9f28b',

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
  md: 14,
  lg: 20,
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
    fontSize: 28,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
    lineHeight: 34
  },
  h2: {
    fontSize: 20,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
    lineHeight: 26
  },
  h3: {
    fontSize: 16,
    fontWeight: '600' as const,
    lineHeight: 22
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
    lineHeight: 22
  },
  caption: {
    fontSize: 13,
    fontWeight: '500' as const,
    lineHeight: 18
  },
  overline: {
    fontSize: 11,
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

export const orderStatusLabels: Record<OrderStatus, string> = {
  PENDIENTE: 'Pendiente',
  ENTREGADO: 'Entregado',
  NO_ENTREGADO: 'No entregado',
  INCIDENCIA: 'Incidencia'
};

export const visitStatusLabels: Record<VisitStatus, string> = {
  PENDIENTE: 'Pendiente', VISITADA: 'Visitada', OMITIDA: 'Omitida'
};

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
