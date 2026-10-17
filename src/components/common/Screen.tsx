import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@shared/theme';

interface ScreenProps {
  children: React.ReactNode;
  padded?: boolean;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  style?: ViewStyle;
  useSafeArea?: boolean;
}

export const Screen: React.FC<ScreenProps> = ({
  children,
  padded = false,
  edges = ['top', 'bottom', 'left', 'right'],
  style,
  useSafeArea = true,
}) => {
  const { theme } = useTheme();
  const backgroundColor = theme.colors.background;

  if (!useSafeArea) {
    return (
      <View
        style={[
          styles.container,
          { backgroundColor },
          padded && { padding: theme.spacing.lg },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <SafeAreaView
      edges={edges}
      style={[
        styles.container,
        { backgroundColor },
        padded && { padding: theme.spacing.lg },
        style,
      ]}
    >
      {children}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
});
