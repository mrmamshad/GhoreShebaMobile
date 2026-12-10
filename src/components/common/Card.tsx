import React from 'react';
import { StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';

import { useTheme } from '@shared/theme';

interface CardProps extends ViewProps {
  elevation?: 'none' | 'sm' | 'md' | 'lg';
  padded?: boolean;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  elevation = 'sm',
  padded = true,
  bordered = false,
  style,
  children,
  ...rest
}) => {
  const { theme } = useTheme();
  const shadowStyle = theme.elevation[elevation];

  return (
    <View
      {...rest}
      style={[
        styles.base,
        shadowStyle,
        {
          backgroundColor: theme.colors.surfaceElevated,
          borderRadius: theme.radius.lg,
          borderColor: theme.colors.border,
        },
        padded ? { padding: theme.spacing.lg } : styles.unpadded,
        bordered ? styles.bordered : styles.unbordered,
        style,
      ]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  base: { overflow: 'hidden' },
  unpadded: { padding: 0 },
  bordered: { borderWidth: 1 },
  unbordered: { borderWidth: 0 },
});
