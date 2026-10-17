import { Platform } from 'react-native';

/**
 * Design tokens for the app. Values are intentionally scale-based (4/8 grid,
 * modular typography scale) so every screen can compose consistent UI without
 * inventing magic numbers.
 */

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
} as const;

export const radius = {
  none: 0,
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
} as const;

export const typography = {
  fontFamily: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: 'System',
  }) as string,
  sizes: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    display: 36,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
  lineHeights: {
    tight: 1.2,
    base: 1.4,
    relaxed: 1.6,
  },
} as const;

export const elevation = {
  none: {
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  sm: {
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;

export const brand = {
  indigo: {
    50: '#eef2ff',
    100: '#e0e7ff',
    200: '#c7d2fe',
    500: '#6366f1',
    600: '#4f46e5',
    700: '#4338ca',
  },
  slate: {
    50: '#f8fafc',
    100: '#f1f5f9',
    200: '#e2e8f0',
    300: '#cbd5e1',
    400: '#94a3b8',
    500: '#64748b',
    700: '#334155',
    900: '#0f172a',
    950: '#020617',
  },
  emerald: {
    500: '#10b981',
    600: '#059669',
  },
  amber: {
    500: '#f59e0b',
  },
  rose: {
    500: '#f43f5e',
    600: '#e11d48',
  },
} as const;

export interface Palette {
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textOnBrand: string;
  placeholder: string;

  primary: string;
  primaryStrong: string;
  primarySoft: string;

  success: string;
  warning: string;
  danger: string;

  overlay: string;
}

/**
 * Light palette aligned with ghoreseba.com — warm cream backgrounds with a
 * deep wine/brown ink for typography. Sampled from the live marketing site:
 *
 *   - Hero heading color : rgb(80, 0, 26)  -> #50001A
 *   - Body copy color    : rgb(84, 3, 40)  -> #540328
 *   - Brand accent (CTA) : rgb(235, 28, 102) -> #EB1C66
 *   - Brand soft pink    : rgb(250, 212, 229) -> #FAD4E5
 *
 * The screenshot the client shared uses a warmer cream background than the
 * near-white site body, so we lean into that warmth (#FFF8F1) to make screens
 * feel welcoming instead of clinical white.
 */
export const lightPalette: Palette = {
  background: '#FFF8F1', // soft warm cream — matches the reference screenshot
  surface: '#FFFFFF', // cards stay pure white for contrast against the cream
  surfaceMuted: '#FBEFE4', // slightly deeper cream for muted sections
  surfaceElevated: '#FFFFFF',
  border: '#F0DFCE', // warm cream border, no cool gray
  borderStrong: '#E4CDB6',
  text: '#50001A', // deep wine-brown ink (from hero heading)
  textMuted: '#7A2A3E', // softer warm brown for secondary copy
  textOnBrand: '#FFFFFF',
  placeholder: '#B48A9A',

  primary: '#EB1C66', // site's primary CTA pink
  primaryStrong: '#A5033C', // darker press / hover state
  primarySoft: '#FAD4E5', // pill / badge background

  success: brand.emerald[600],
  warning: brand.amber[500],
  danger: brand.rose[600],

  overlay: 'rgba(80, 0, 26, 0.45)', // brown-tinted scrim to match the palette
};

export const darkPalette: Palette = {
  background: brand.slate[950],
  surface: brand.slate[900],
  surfaceMuted: '#111827',
  surfaceElevated: '#1e293b',
  border: '#1f2937',
  borderStrong: brand.slate[700],
  text: brand.slate[50],
  textMuted: brand.slate[400],
  textOnBrand: '#ffffff',
  placeholder: brand.slate[500],

  primary: brand.indigo[500],
  primaryStrong: brand.indigo[600],
  primarySoft: 'rgba(99, 102, 241, 0.16)',

  success: brand.emerald[500],
  warning: brand.amber[500],
  danger: brand.rose[500],

  overlay: 'rgba(2, 6, 23, 0.6)',
};

export type ThemeName = 'light' | 'dark';

export interface Theme {
  name: ThemeName;
  colors: Palette;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  elevation: typeof elevation;
}

export const lightTheme: Theme = {
  name: 'light',
  colors: lightPalette,
  spacing,
  radius,
  typography,
  elevation,
};

export const darkTheme: Theme = {
  name: 'dark',
  colors: darkPalette,
  spacing,
  radius,
  typography,
  elevation,
};

export const themes = {
  light: lightTheme,
  dark: darkTheme,
} as const;
