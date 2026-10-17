import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Screen } from '@shared/components';
import { useTheme } from '@shared/theme';

interface Props {
  /**
   * i18n key path for the title (without the `dashboard.` prefix).
   * The screen looks up `dashboard.<titleKey>.title` and
   * `dashboard.<titleKey>.placeholder` so a single component serves
   * About Us, Rate Us, and any future static-content screen.
   */
  titleKey: 'aboutUs' | 'rateUs';
}

/**
 * Static-content placeholder used for screens whose copy hasn't been
 * finalised yet (About Us, Rate Us). Drop the real content into the
 * `dashboard.<key>` i18n block when it's ready; this component renders
 * a clean centered card so the layout still looks finished.
 */
export const PlaceholderScreen: React.FC<Props> = ({ titleKey }) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const title = t(`dashboard.${titleKey}.title` as const);
  const body = t(`dashboard.${titleKey}.placeholder` as const);

  return (
    <Screen>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surfaceElevated,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.lg,
            margin: theme.spacing.lg,
            padding: theme.spacing['2xl'],
          },
        ]}
      >
        <Text style={[styles.title, { color: theme.colors.text }]}>
          {title}
        </Text>
        <Text
          style={[styles.body, { color: theme.colors.textMuted }]}
        >
          {body}
        </Text>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
  },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  body: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
