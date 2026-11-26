export const colors = {
  forest: '#1F3D2B',
  forestDeep: '#172F21',
  bone: '#F7F5F0',
  linen: '#EFECE4',
  white: '#FFFFFF',
  sage: '#CFDCCB',
  sageLight: '#E8EEE4',
  sageEdge: '#B8C9B4',
  ink: '#1D2921',
  muted: '#56635A',
  hairline: '#DFE4DB',
  warm: '#8A4028',
  warmSurface: '#F3E5DD',
} as const;

export type ColorToken = keyof typeof colors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  xxl: 36,
  xxxl: 52,
} as const;

export const radii = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const typography = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
  mono: 'GeistMono_400Regular',
  monoMedium: 'GeistMono_500Medium',
} as const;
