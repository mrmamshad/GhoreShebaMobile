import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAuth, UnsupportedUserKindError } from '@features/auth';
import { getApiErrorMessage, normalizeApiError } from '@shared/api';
import { Button, Card, Input, Screen } from '@shared/components';
import { createRateLimiter, isValidEmail, logger } from '@shared/lib';
import { useTheme } from '@shared/theme';

import type { AuthStackParamList } from '../../../navigation/types';

// Full brand logo with TM mark.
const brandLogoWithTagline = require('../../../../assets/brand/tm_logo-transparent.png');

/**
 * Single-screen login with a segmented role toggle at the top. Both fields
 * are always visible below the toggle so returning users can sign in with a
 * single tap. Admin/company accounts are intentionally not represented — that
 * surface lives on the web admin panel.
 */

type Role = 'customer' | 'provider';

const loginRateLimiter = createRateLimiter({
  maxAttempts: 5,
  windowMs: 60_000,
  cooldownMs: 60_000,
});

type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
  const { loginCustomer, loginStaff } = useAuth();
  const { theme } = useTheme();
  const { width, height } = useWindowDimensions();
  const { t } = useTranslation();

  // Responsive sizing — shrink the hero on shorter viewports so that on
  // compact devices (~640dp tall) the form still fits above the keyboard
  // without scrolling. Values below chosen empirically against 5.5"–6.7"
  // Android handsets and iPhone SE.
  const scrollRef = useRef<ScrollView>(null);
  const isCompact = height < 720;
  // Keep layout stable when the keyboard opens. Android already resizes the
  // window via adjustResize, so shrinking the hero again creates a large gap.
  const isShortScreen = height < 680;
  const logoSize = isShortScreen ? 100 : isCompact ? 108 : 148;
  const heroTopPad = isShortScreen ? 18 : isCompact ? 16 : 28;
  const headerGap = isShortScreen ? -10 : isCompact ? -10 : -12;
  const scrollBottomPad = isShortScreen ? 60 : 80;
  const horizontalPad = width < 380 ? 16 : 24;

  const [role, setRole] = useState<Role>('customer');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(rise, {
        toValue: 0,
        duration: 560,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, rise]);

  // Reset transient state when switching between roles.
  const selectRole = (next: Role) => {
    if (next === role) return;
    setRole(next);
    setError(null);
  };

  const canSubmit = useMemo(
    () => identifier.trim().length > 0 && password.length > 0 && !loading,
    [identifier, password, loading],
  );

  const handleLogin = async () => {
    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      setError(t('login.fillBothFields'));
      return;
    }

    if (role === 'provider' && !isValidEmail(trimmed)) {
      setError(t('login.invalidEmail'));
      return;
    }

    const limitState = loginRateLimiter.tryConsume();
    if (limitState.isBlocked) {
      const seconds = Math.ceil(limitState.cooldownRemainingMs / 1000);
      setError(t('login.tooManyAttempts', { seconds }));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (role === 'customer') {
        await loginCustomer(trimmed, password);
      } else {
        await loginStaff(trimmed, password);
      }
      loginRateLimiter.reset();
    } catch (loginError: unknown) {
      logger.warn('login_failed', { role, identifier: trimmed });

      // The user typed valid credentials but the account belongs to a
      // company / admin / staff user — that surface lives on the web
      // admin panel, not the mobile app. AuthContext already cleared
      // the token and revoked it server-side, so all we need to do
      // here is show a clear message.
      if (loginError instanceof UnsupportedUserKindError) {
        setError(t('login.adminAccountNotAllowed'));
        return;
      }

      // Backend signals "account pending admin verification" with a 403
      // (forbidden) AND a machine-readable marker in the error payload —
      // either a `code`/`reason` of `pending_verification` or the classic
      // status string. When we see that, take the user to the dedicated
      // waiting screen instead of just showing a red error banner, so the
      // affordance ("wait for admin") is unmissable.
      const normalized = normalizeApiError(loginError);
      const rawData = (
        loginError as { response?: { data?: Record<string, unknown> } }
      )?.response?.data;
      const marker =
        (rawData?.code as string | undefined) ??
        (rawData?.reason as string | undefined) ??
        (rawData?.status as string | undefined);
      const isPending =
        normalized.kind === 'forbidden' &&
        (marker === 'NOT_VERIFIED' ||
          marker === 'pending_verification' ||
          marker === 'unverified' ||
          /verif/i.test(normalized.message));

      if (isPending && role === 'provider') {
        setLoading(false);
        navigation.navigate('PendingVerification', {
          source: 'login',
          email: trimmed,
        });
        return;
      }

      setError(getApiErrorMessage(loginError, t('login.loginFailed')));
    } finally {
      setLoading(false);
    }
  };

  // App is light-only — a soft slate wash on the light background.
  const accentColor = 'rgba(15, 23, 42, 0.05)';

  return (
    <Screen>
      {/* Ambient diagonal accents */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
          style={[
            styles.accentLine,
            {
              backgroundColor: accentColor,
              top: '10%',
              left: -width * 0.2,
              width: width * 1.4,
              transform: [{ rotate: '-14deg' }],
            },
          ]}
        />
        <View
          style={[
            styles.accentLine,
            {
              backgroundColor: accentColor,
              top: '15%',
              left: -width * 0.2,
              width: width * 1.4,
              transform: [{ rotate: '-14deg' }],
              opacity: 0.6,
            },
          ]}
        />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        // Use padding on both platforms so KAV lifts the focused field
        // above the keyboard. Combined with the scroll-into-view helper
        // below this gives a visible gap between the field and the
        // system keyboard.
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          // Android dismisses the keyboard on any drag while typing —
          // annoying when reaching the Register CTA below the fold. Keep
          // it only on iOS, same as RegisterCustomerScreen.
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
          contentContainerStyle={[
            styles.scroll,
            {
              paddingHorizontal: horizontalPad,
              paddingTop: heroTopPad,
              // Extra breathing room at the bottom so the password field and
              // sign-in button can scroll comfortably above the keyboard.
              paddingBottom: scrollBottomPad,
            },
          ]}
          showsVerticalScrollIndicator={false}
          // Let content bounce/scroll freely when the keyboard opens so the
          // user can always reach the button — previously this was disabled
          // and caused the form to be clipped on ~6" devices.
          bounces
          overScrollMode="auto"
          automaticallyAdjustKeyboardInsets
          ref={scrollRef}
        >
          {/* Language toggle — temporarily hidden. Bilingual infrastructure
              (i18n + LanguageContext + translations) remains wired so we can
              re-enable this in a future release once Bangla copy is fully
              reviewed by the client for every screen. */}
          {/* <View style={styles.langRow}>
            <LanguageToggle compact />
          </View> */}

          {/* Brand logo (full with tagline) */}
          <Animated.View
            style={[
              styles.header,
              {
                opacity: fade,
                transform: [{ translateY: rise }],
                marginBottom: headerGap,
              },
            ]}
          >
            <Image
              source={brandLogoWithTagline}
              style={{ width: logoSize, height: logoSize }}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
              accessibilityLabel={t('brand.name')}
            />
          </Animated.View>

          {/* Welcome heading — "Ghore" / "ঘরে" tinted pink to match the
              wordmark inside the logo above. */}
          <Text style={[styles.welcomeHeading, { color: theme.colors.text }]}>
            {renderWelcomeHeading(t, theme.colors.primary)}
          </Text>
          <Text style={[styles.selectPrompt, { color: theme.colors.text }]}>
            {t('login.selectPrompt')}
          </Text>

          {/* Segmented role pill */}
          <View
            style={[
              styles.segment,
              {
                backgroundColor: theme.colors.surfaceMuted,
                borderRadius: theme.radius.pill,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <SegmentTab
              label={t('login.getServices')}
              active={role === 'customer'}
              onPress={() => selectRole('customer')}
              theme={theme}
            />
            <SegmentTab
              label={t('login.provideServices')}
              active={role === 'provider'}
              onPress={() => selectRole('provider')}
              theme={theme}
            />
          </View>

          <Card style={{ padding: isShortScreen ? 16 : 20 }}>
            {error ? (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: `${theme.colors.danger}14`,
                    borderRadius: theme.radius.md,
                    borderLeftWidth: 3,
                    borderLeftColor: theme.colors.danger,
                  },
                ]}
              >
                <Text
                  style={[styles.errorText, { color: theme.colors.danger }]}
                >
                  {error}
                </Text>
              </View>
            ) : null}

            <Input
              label={
                role === 'customer' ? t('login.emailOrPhone') : t('login.email')
              }
              value={identifier}
              onChangeText={setIdentifier}
              placeholder={
                role === 'customer'
                  ? t('login.emailOrPhonePlaceholder')
                  : t('login.emailPlaceholder')
              }
              keyboardType={role === 'customer' ? 'default' : 'email-address'}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={role === 'customer' ? 'username' : 'email'}
              textContentType="username"
              importantForAutofill="yes"
            />
            <Input
              label={t('login.password')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('login.passwordPlaceholder')}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              importantForAutofill="yes"
              onFocus={() => {
                // Nudge the ScrollView just enough so the password field and
                // Sign in button clear the system keyboard, but not so far
                // that the field jumps to the top of the screen.
                setTimeout(() => {
                  scrollRef.current?.scrollTo({ y: 120, animated: true });
                }, 120);
              }}
            />
            <View style={{ height: 6 }} />
            <Button
              title={t('login.signIn')}
              size="lg"
              onPress={handleLogin}
              loading={loading}
              disabled={!canSubmit}
            />

            {/*
              Self-registration CTA. Both roles now have a self-service
              onboarding path, but they behave very differently on the
              backend — provider registrations create a pending row that
              needs admin approval, while customer registrations go
              live immediately and auto-sign the user in. The copy
              beneath each button hints at that distinction.
            */}
            <View style={styles.registerBlock}>
              <View
                style={[
                  styles.divider,
                  { backgroundColor: theme.colors.border },
                ]}
              />
              {role === 'provider' ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('login.providerRegisterCta')}
                    onPress={() => navigation.navigate('RegisterProvider')}
                    hitSlop={8}
                    style={styles.registerCta}
                  >
                    <Text
                      style={[
                        styles.registerCtaText,
                        { color: theme.colors.primary },
                      ]}
                    >
                      {t('login.providerRegisterCta')}
                    </Text>
                  </Pressable>
                  <Text
                    style={[
                      styles.registerHelper,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    {t('login.providerRegisterHelper')}
                  </Text>
                </>
              ) : (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('login.customerRegisterCta')}
                    onPress={() => navigation.navigate('RegisterCustomer')}
                    hitSlop={8}
                    style={styles.registerCta}
                  >
                    <Text
                      style={[
                        styles.registerCtaText,
                        { color: theme.colors.primary },
                      ]}
                    >
                      {t('login.customerRegisterCta')}
                    </Text>
                  </Pressable>
                  <Text
                    style={[
                      styles.registerHelper,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    {t('login.customerRegisterHelper')}
                  </Text>
                </>
              )}
            </View>
          </Card>

          <View style={styles.footerBlock}>
            <Text
              style={[styles.footerBrand, { color: theme.colors.textMuted }]}
            >
              {t('brand.footer')}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
};

/**
 * Render the "Welcome to Ghore Seba" heading with the brand-half of the
 * wordmark ("Ghore" / "ঘরে") tinted pink to mirror the wordmark inside the
 * logo image directly above it. We keep the copy inside translation JSON so
 * localised strings stay editable, but rely on a known marker word for the
 * split — same technique the website uses for the same phrase.
 */
function renderWelcomeHeading(t: (key: string) => string, accentColor: string) {
  const full = t('login.welcome');
  // English key: "Welcome to Ghore Seba"          → tint "Ghore"
  // Bangla  key: "ঘরে সেবায় স্বাগতম"                   → tint "ঘরে"
  const englishMarker = 'Ghore';
  const banglaMarker = 'ঘরে';

  let marker: string | null = null;
  if (full.includes(englishMarker)) marker = englishMarker;
  else if (full.includes(banglaMarker)) marker = banglaMarker;

  if (!marker) return full;

  const index = full.indexOf(marker);
  const before = full.slice(0, index);
  const after = full.slice(index + marker.length);

  return (
    <>
      {before}
      <Text style={{ color: accentColor }}>{marker}</Text>
      {after}
    </>
  );
}

interface SegmentTabProps {
  label: string;
  active: boolean;
  onPress: () => void;
  theme: ReturnType<typeof useTheme>['theme'];
}

const SegmentTab: React.FC<SegmentTabProps> = ({
  label,
  active,
  onPress,
  theme,
}) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="tab"
    accessibilityState={{ selected: active }}
    accessibilityLabel={label}
    style={({ pressed }) => [
      styles.segmentTab,
      {
        backgroundColor: active ? theme.colors.primary : 'transparent',
        borderRadius: theme.radius.pill,
        opacity: pressed ? 0.9 : 1,
      },
    ]}
  >
    <Text
      style={[
        styles.segmentText,
        {
          color: active ? theme.colors.textOnBrand : theme.colors.text,
        },
      ]}
      numberOfLines={1}
    >
      {label}
    </Text>
  </Pressable>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    // Top-anchored so that switching between the two role tabs doesn't
    // vertically re-center the composition (different footer copy for
    // customer vs provider would otherwise cause the whole form to jump).
    // paddingTop / paddingBottom are overridden inline for responsive
    // behaviour (see the ScrollView contentContainerStyle above).
    justifyContent: 'flex-start',
  },
  accentLine: {
    position: 'absolute',
    height: 1,
  },

  langRow: {
    alignItems: 'flex-end',
    marginBottom: 4,
  },

  header: {
    alignItems: 'center',
    // marginBottom is overridden inline for responsive behaviour.
  },

  welcomeHeading: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  selectPrompt: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 16,
    opacity: 0.85,
  },

  segment: {
    flexDirection: 'row',
    borderWidth: 1,
    padding: 4,
    marginBottom: 18,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  errorBanner: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
  },

  footerBlock: {
    alignItems: 'center',
    marginTop: 20,
  },
  footerBrand: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },

  registerBlock: {
    marginTop: 16,
    alignItems: 'center',
  },
  divider: {
    alignSelf: 'stretch',
    height: StyleSheet.hairlineWidth,
    marginBottom: 12,
    opacity: 0.6,
  },
  registerCta: {
    paddingVertical: 6,
  },
  registerCtaText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  registerHelper: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 8,
  },
});
