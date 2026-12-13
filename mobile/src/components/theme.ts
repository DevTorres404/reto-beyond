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
