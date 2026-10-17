import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@shared/theme';

interface Props {
  message?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<Props> = ({
  message = 'Something went wrong',
  onRetry,
}) => {
  const { theme } = useTheme();

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: `${theme.colors.danger}1F`,
            borderRadius: theme.radius.pill,
          },
        ]}
      >
        <Text style={[styles.icon, { color: theme.colors.danger }]}>!</Text>
      </View>
      <Text style={[styles.message, { color: theme.colors.textMuted }]}>
        {message}
      </Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={[
            styles.button,
            {
              backgroundColor: theme.colors.primary,
              borderRadius: theme.radius.md,
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: theme.colors.textOnBrand }]}>
            Try again
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  iconWrap: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  icon: { fontSize: 30, fontWeight: '800' },
  message: {
    textAlign: 'center',
    marginBottom: 16,
    fontSize: 14,
    lineHeight: 20,
  },
  button: { paddingHorizontal: 20, paddingVertical: 10 },
  buttonText: { fontWeight: '600' },
});
