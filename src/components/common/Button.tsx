import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';

import { useTheme } from '@shared/theme';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'outline'
  | 'ghost';

export type ButtonSize = 'sm' | 'md' | 'lg';

interface Props {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

const sizePadding: Record<ButtonSize, { paddingVertical: number; paddingHorizontal: number; fontSize: number }> = {
  sm: { paddingVertical: 8, paddingHorizontal: 12, fontSize: 13 },
  md: { paddingVertical: 12, paddingHorizontal: 16, fontSize: 15 },
  lg: { paddingVertical: 16, paddingHorizontal: 20, fontSize: 16 },
};

export const Button: React.FC<Props> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading,
  disabled,
  fullWidth = true,
  style,
  accessibilityLabel,
}) => {
  const { theme } = useTheme();
  const isDisabled = disabled || loading;

  const { background, borderColor, textColor } = useMemo(() => {
    switch (variant) {
      case 'secondary':
        return {
          background: theme.colors.surfaceMuted,
          borderColor: theme.colors.border,
          textColor: theme.colors.text,
        };
      case 'danger':
        return {
          background: theme.colors.danger,
          borderColor: theme.colors.danger,
          textColor: theme.colors.textOnBrand,
        };
      case 'outline':
        return {
          background: 'transparent',
          borderColor: theme.colors.primary,
          textColor: theme.colors.primary,
        };
      case 'ghost':
        return {
          background: 'transparent',
          borderColor: 'transparent',
          textColor: theme.colors.primary,
        };
      case 'primary':
      default:
        return {
          background: theme.colors.primary,
          borderColor: theme.colors.primary,
          textColor: theme.colors.textOnBrand,
        };
    }
  }, [theme, variant]);

  const sizing = sizePadding[size];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: background,
          borderColor,
          paddingVertical: sizing.paddingVertical,
          paddingHorizontal: sizing.paddingHorizontal,
          borderRadius: theme.radius.md,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        pressed && !isDisabled ? styles.pressed : null,
        isDisabled ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <Text
          style={[
            styles.text,
            {
              color: textColor,
              fontSize: sizing.fontSize,
              fontWeight: theme.typography.weights.semibold,
            },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.5 },
  text: { letterSpacing: 0.2 },
});
