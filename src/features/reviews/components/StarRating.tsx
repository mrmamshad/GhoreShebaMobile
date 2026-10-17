import React, { useCallback } from 'react';
import {
  AccessibilityRole,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { useTheme } from '@shared/theme';
import { MAX_RATING, MIN_RATING } from '@features/reviews/api';

interface StarRatingProps {
  /** Current rating value 0..MAX_RATING. 0 means "not rated yet". */
  value: number;
  /** Called with the new rating when a star is tapped. Omit to render read-only. */
  onChange?: (rating: number) => void;
  /** Star glyph size in px. Defaults to 28 for interactive, 16 for display. */
  size?: number;
  /** Show the numeric value + "of 5" next to the stars. */
  showValue?: boolean;
  /** Accessibility label prefix, e.g. "Provider rating". */
  label?: string;
  style?: ViewStyle;
}

/**
 * A row of MAX_RATING stars. Fully controlled — the parent owns the state so
 * the same component works for both interactive input and read-only display
 * (average rating, historical review, etc.).
 *
 * Rendering uses Unicode glyphs (★/☆) so we don't pull in an icon library
 * just for this widget.
 */
export const StarRating: React.FC<StarRatingProps> = ({
  value,
  onChange,
  size,
  showValue = false,
  label,
  style,
}) => {
  const { theme } = useTheme();
  const interactive = typeof onChange === 'function';
  const glyphSize = size ?? (interactive ? 32 : 18);

  const handlePress = useCallback(
    (starIndex: number) => {
      if (!onChange) return;
      // Tapping the currently-selected star clears it back to (starIndex - 1)
      // so users can undo a mis-tap by re-pressing the same star.
      const next = value === starIndex ? starIndex - 1 : starIndex;
      onChange(Math.max(0, Math.min(MAX_RATING, next)));
    },
    [onChange, value],
  );

  const stars = [];
  for (let i = MIN_RATING; i <= MAX_RATING; i += 1) {
    const filled = i <= value;
    const glyph = filled ? '★' : '☆';
    const color = filled ? theme.colors.warning ?? theme.colors.primary : theme.colors.border;

    const starNode = (
      <Text
        style={[
          styles.glyph,
          { fontSize: glyphSize, color, lineHeight: glyphSize * 1.1 },
        ]}
        // On Android, emoji rendering can eat padding; a small margin keeps
        // the tappable area separated from neighbouring stars.
      >
        {glyph}
      </Text>
    );

    if (interactive) {
      const accessibilityRole: AccessibilityRole = 'button';
      stars.push(
        <Pressable
          key={i}
          onPress={() => handlePress(i)}
          accessibilityRole={accessibilityRole}
          accessibilityLabel={`${label ?? 'Rating'} ${i} of ${MAX_RATING}`}
          accessibilityState={{ selected: filled }}
          hitSlop={6}
          style={({ pressed }) => [
            styles.tapTarget,
            pressed ? { opacity: 0.6 } : null,
          ]}
        >
          {starNode}
        </Pressable>,
      );
    } else {
      stars.push(
        <View key={i} style={styles.tapTarget}>
          {starNode}
        </View>,
      );
    }
  }

  return (
    <View
      style={[styles.row, style]}
      accessibilityRole={interactive ? undefined : 'text'}
      accessibilityLabel={
        !interactive && label
          ? `${label}: ${value.toFixed(1)} out of ${MAX_RATING}`
          : undefined
      }
    >
      {stars}
      {showValue ? (
        <Text
          style={[
            styles.value,
            { color: theme.colors.textMuted, fontSize: Math.max(12, glyphSize * 0.5) },
          ]}
        >
          {value ? value.toFixed(1) : '—'}
          <Text style={{ opacity: 0.6 }}> / {MAX_RATING}</Text>
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tapTarget: {
    paddingHorizontal: 2,
  },
  glyph: {
    textAlign: 'center',
  },
  value: {
    marginLeft: 8,
    fontVariant: ['tabular-nums'],
  },
});
