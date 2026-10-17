import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { useTheme } from '@shared/theme';
import type { ReviewSummary } from '@features/reviews/api';

import { StarRating } from './StarRating';

interface Props {
  summary: ReviewSummary | null | undefined;
  style?: ViewStyle;
  compact?: boolean;
}

/**
 * A compact "★★★★☆ 4.3 (127)" badge used in list rows and profile headers.
 * Renders a neutral placeholder if the subject has no reviews yet — this
 * keeps layouts stable while the API is still loading or empty.
 */
export const ReviewSummaryBadge: React.FC<Props> = ({
  summary,
  style,
  compact = false,
}) => {
  const { theme } = useTheme();

  if (!summary || summary.total === 0) {
    return (
      <View style={[styles.row, style]}>
        <StarRating value={0} size={compact ? 14 : 18} />
        <Text
          style={[
            styles.label,
            { color: theme.colors.textMuted, fontSize: compact ? 12 : 13 },
          ]}
        >
          No reviews yet
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.row, style]}>
      <StarRating value={summary.average} size={compact ? 14 : 18} />
      <Text
        style={[
          styles.avg,
          {
            color: theme.colors.text,
            fontSize: compact ? 13 : 14,
            fontWeight: theme.typography.weights.semibold,
          },
        ]}
      >
        {summary.average.toFixed(1)}
      </Text>
      <Text
        style={[
          styles.total,
          {
            color: theme.colors.textMuted,
            fontSize: compact ? 12 : 13,
          },
        ]}
      >
        ({summary.total})
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { marginLeft: 8 },
  avg: { marginLeft: 8, fontVariant: ['tabular-nums'] },
  total: { marginLeft: 4, fontVariant: ['tabular-nums'] },
});
