// ==================== DESIGN SYSTEM ====================
// Modern Design Tokens for TGS Tap (Neumorphic Style)

export const colors = {
  BLUE: '#0A0BA4',
  BLUE_LIGHT: '#1E20D5',
  BLUE_MUTED: '#E0E0FF',
  BLUE_DARK: '#05065E',
  WHITE: '#FFFFFF',
  TEXT_DARK: '#1E293B',
  TEXT_MUTED: '#64748B',
  TEXT_LIGHT: '#94A3B8',
  SUCCESS: '#059669',
  SUCCESS_LIGHT: '#F0FDF4',
  SUCCESS_BORDER: '#BBF7D0',
  ERROR: '#DC2626',
  ERROR_LIGHT: '#FEF2F2',
  ERROR_BORDER: '#FECACA',
  WARNING: '#D97706',
  WARNING_LIGHT: '#FFFBEB',
  WARNING_BORDER: '#FDE68A',
  ORANGE: '#EA580C',
  ORANGE_LIGHT: '#FFF7ED',
  GRAY_LIGHT: '#F1F5F9',
  GRAY_BG: '#F8FAFC',
  BG_PRIMARY: '#0A0BA4',
  SHADOW_COLOR: '#000000',
  NEU_HIGHLIGHT: '#1618EB', // vibrant lighter blue for high-fidelity neumorphism highlight
  NEU_SHADOW: '#040552',    // dark navy shadow for depth
};

export const typography = {
  h1: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.TEXT_DARK,
    letterSpacing: 0.5,
  },
  h2: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.TEXT_DARK,
  },
  h3: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.TEXT_DARK,
  },
  body: {
    fontSize: 14,
    fontWeight: '400',
    color: colors.TEXT_DARK,
    lineHeight: 20,
  },
  bodySmall: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.TEXT_MUTED,
    lineHeight: 16,
  },
  caption: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.TEXT_LIGHT,
  },
  button: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.WHITE,
    letterSpacing: 0.3,
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
};

export const shadows = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  light: {
    shadowColor: colors.SHADOW_COLOR,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  medium: {
    shadowColor: colors.SHADOW_COLOR,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  strong: {
    shadowColor: colors.SHADOW_COLOR,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
  },
  glow: {
    shadowColor: colors.BLUE,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  // High-fidelity Neumorphic outer shadow (extruded)
  neumorphicOuter: {
    shadowColor: colors.NEU_SHADOW,
    shadowOffset: { width: 6, height: 6 },
    shadowOpacity: 0.9,
    shadowRadius: 10,
    elevation: 6,
  },
  // High-fidelity Neumorphic light highlight
  neumorphicHighlight: {
    shadowColor: colors.NEU_HIGHLIGHT,
    shadowOffset: { width: -6, height: -6 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 4,
  },
};

export const layout = {
  maxContentWidth: 430,
  maxAdminWidth: 800,
  touchTargetMin: 44,
};
