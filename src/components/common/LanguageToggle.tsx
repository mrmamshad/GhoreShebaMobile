import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useLanguage } from '@i18n/LanguageContext';
import { useTheme } from '@shared/theme';

/**
 * Small pill-shaped button that flips the app language between English and
 * Bangla. Placed on the login screen top-right and inside Settings so users
 * can switch at any time.
 */
export const LanguageToggle: React.FC<{ compact?: boolean }> = ({
  compact,
}) => {
  const { language, toggleLanguage } = useLanguage();
  const { theme } = useTheme();

  const label = language === 'en' ? 'বাংলা' : 'English';

  return (
    <Pressable
      onPress={toggleLanguage}
      accessibilityRole="button"
      accessibilityLabel={`Switch to ${label}`}
      hitSlop={8}
      style={({ pressed }) => [
        styles.pill,
        {
          borderColor: theme.colors.primary,
          backgroundColor: pressed
            ? theme.colors.primarySoft
            : 'transparent',
          borderRadius: theme.radius.pill,
          paddingHorizontal: compact ? 10 : 14,
          paddingVertical: compact ? 5 : 7,
        },
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            color: theme.colors.primary,
            fontSize: compact ? 12 : 13,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderWidth: 1.2,
  },
  text: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
