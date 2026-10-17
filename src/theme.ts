import { lightPalette, radius as radiusTokens, spacing as spacingTokens } from './shared/theme/tokens';

/**
 * Legacy theme surface. Kept as a compatibility shim while call sites migrate
 * to `useTheme()` from `@shared/theme`. New code should import from
 * `@shared/theme` and consume tokens via the ThemeProvider so light/dark mode
 * work correctly.
 */

export const colors = {
  primary: lightPalette.primary,
  text: lightPalette.text,
  muted: lightPalette.textMuted,
  border: lightPalette.border,
  bg: lightPalette.background,
  card: lightPalette.surface,
  error: lightPalette.danger,
  success: lightPalette.success,
  placeholder: lightPalette.placeholder,
  primarySoft: lightPalette.primarySoft,
};

export const radius = {
  sm: radiusTokens.sm,
  md: radiusTokens.md,
  lg: radiusTokens.lg,
};

export const spacing = {
  xs: spacingTokens.xs,
  sm: spacingTokens.sm,
  md: spacingTokens.md,
  lg: spacingTokens.lg,
  xl: spacingTokens['2xl'],
};
