import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Button, Card, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';

import type { AuthStackParamList } from '../../../navigation/types';

/**
 * Success / waiting screen shown after a Service Provider self-registers,
 * or when a login attempt hits a `pending_verification` account.
 *
 * The screen has no auth side effects — it is a pure informational surface
 * whose only affordance is "Back to sign in".
 */

type Props = NativeStackScreenProps<AuthStackParamList, 'PendingVerification'>;

export const PendingVerificationScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const source = route.params?.source ?? 'register';
  const email = route.params?.email;

  const title =
    source === 'login'
      ? t('pendingVerification.loginBlockedTitle')
      : t('pendingVerification.title');

  const message =
    source === 'login'
      ? t('pendingVerification.loginBlockedMessage')
      : t('pendingVerification.message');

  const handleBack = () => {
    // Prefer popToTop so we always land on Login regardless of how we got
    // here (register success flow vs login-blocked flow).
    if (navigation.canGoBack()) {
      navigation.popToTop();
    } else {
      navigation.navigate('Login');
    }
  };

  return (
    <Screen>
      <View style={styles.container}>
        <Card style={styles.card}>
          <View
            style={[
              styles.iconBubble,
              {
                backgroundColor: `${theme.colors.primary}18`,
                borderRadius: theme.radius.pill,
              },
            ]}
            accessibilityElementsHidden
          >
            <Text
              style={[styles.iconGlyph, { color: theme.colors.primary }]}
            >
              ⌛
            </Text>
          </View>

          <Text
            style={[styles.title, { color: theme.colors.text }]}
            accessibilityRole="header"
          >
            {title}
          </Text>

          <Text style={[styles.message, { color: theme.colors.textMuted }]}>
            {message}
          </Text>

          {email ? (
            <View
              style={[
                styles.emailChip,
                {
                  backgroundColor: theme.colors.surfaceMuted,
                  borderRadius: theme.radius.md,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text style={[styles.emailText, { color: theme.colors.text }]}>
                {email}
              </Text>
            </View>
          ) : null}

          <Text style={[styles.hint, { color: theme.colors.textMuted }]}>
            {t('pendingVerification.hint')}
          </Text>

          <View style={{ height: 12 }} />
          <Button
            title={t('pendingVerification.backToLogin')}
            size="lg"
            onPress={handleBack}
          />
        </Card>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  card: {
    padding: 24,
    alignItems: 'center',
  },
  iconBubble: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  iconGlyph: {
    fontSize: 34,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: 0.2,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 12,
  },
  emailChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 12,
  },
  emailText: {
    fontSize: 13,
    fontWeight: '600',
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
  },
});
