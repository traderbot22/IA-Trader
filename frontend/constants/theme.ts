import { Platform } from 'react-native';

export const COLORS = {
  background: '#0B0E11',
  surface: '#1E2329',
  surfaceHighlight: '#2B3139',
  primary: '#FCD535',
  primaryText: '#212833',
  secondary: '#474D57',
  success: '#0ECB81',
  danger: '#F6465D',
  textPrimary: '#EAECEF',
  textSecondary: '#848E9C',
  textTertiary: '#5E6673',
  border: '#2B3139',
  overlay: 'rgba(11, 14, 17, 0.85)',
  inputBackground: '#2B3139',
  warning: '#F0B90B',
};

export const FONTS = {
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) as string,
  regular: Platform.select({ ios: 'System', android: 'Roboto', default: 'System' }) as string,
};

export const SIZES = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const RADIUS = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 999,
};
