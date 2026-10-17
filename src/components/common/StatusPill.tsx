import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@shared/theme';

export type Status =
  | 'pending'
  | 'assigned'
  | 'active'
  | 'completed'
  | 'cancelled'
  | 'inactive';

interface Props {
  status: Status | string;
  label?: string;
  /**
   * Render as a coloured background pill. Colours match the order-flow
   * conventions the client asked for:
   *   - completed → success green
   *   - pending   → light pink (primarySoft)
   *   - assigned  → primary pink (same as the filled "View invoice" button)
   *   - everything else falls back to a muted outline pill.
   */
  colored?: boolean;
}

/**
 * Modes:
 * - plain (default): label as plain text, app's standard dark wine-brown
 *   colour — used everywhere the status is secondary text.
 * - colored: pill with a per-status background, used on detail screens
 *   where the status is the visual headline.
 */
export const StatusPill: React.FC<Props> = ({ status, label, colored }) => {
  const { theme } = useTheme();
  const text = statusLabel(status);

  if (!colored) {
    return (
      <Text style={[styles.text, { color: theme.colors.text }]}>
        {label ?? text}
      </Text>
    );
  }

  let bg = theme.colors.border;
  let fg = theme.colors.text;
  switch (status) {
    case 'completed':
      bg = theme.colors.success;
      fg = theme.colors.textOnBrand;
      break;
    case 'pending':
      bg = theme.colors.primarySoft;
      fg = '#E11D48';
      break;
    case 'assigned':
      bg = theme.colors.primary;
      fg = theme.colors.textOnBrand;
      break;
    case 'active':
      bg = theme.colors.primarySoft;
      fg = '#E11D48'; // rose pink
      break;
    case 'cancelled':
      bg = theme.colors.danger;
      fg = theme.colors.textOnBrand;
      break;
    default:
      bg = theme.colors.surfaceMuted;
      fg = theme.colors.textMuted;
      break;
  }

  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{label ?? text}</Text>
    </View>
  );
};

function statusLabel(status: string): string {
  switch (status) {
    case 'assigned':
      return 'Assigned';
    case 'active':
      return 'Active';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'inactive':
      return 'Inactive';
    case 'pending':
    default:
      return 'Pending';
  }
}

const styles = StyleSheet.create({
  text: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
});
