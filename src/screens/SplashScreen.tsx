import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { useTranslation } from 'react-i18next';

import { useTheme } from '@shared/theme';

// Brand symbol — heart + stethoscope + hands. Rendered above the wordmark
// on the splash screen and available for reuse in headers/empty states via
// `require('@assets/brand/symbol.png')`.
const brandSymbol = require('../../assets/brand/symbol.png');

/**
 * Editorial, restrained splash screen.
 *
 * Design intent:
 *  - Off-white / near-black surface (theme-aware) — not a flat brand wash
 *  - Bilingual wordmark treats brand as typography, not a bounded logo
 *  - Thin diagonal accent lines add composition without ornament
 *  - Fade + subtle upward slide on mount; pulsing dot row replaces the
 *    generic ActivityIndicator wheel
 *  - Bottom-anchored micro-copy for context (city / edition)
 *
 * No new native dependencies — everything uses core RN primitives.
 */
export const SplashScreen: React.FC = () => {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const { t } = useTranslation();

  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(12)).current;
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(rise, {
        toValue: 0,
        duration: 620,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const pulse = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 1,
            duration: 480,
            delay,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0.3,
            duration: 480,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      );

    const anim1 = pulse(dot1, 0);
    const anim2 = pulse(dot2, 160);
    const anim3 = pulse(dot3, 320);
    anim1.start();
    anim2.start();
    anim3.start();

    return () => {
      anim1.stop();
      anim2.stop();
      anim3.stop();
    };
  }, [fade, rise, dot1, dot2, dot3]);

  // App is light-only — a soft slate wash on the light background.
  const accentColor = 'rgba(15, 23, 42, 0.06)'; // slate-900 @ 6%

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      {/* Diagonal accent lines — quiet composition */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
          style={[
            styles.accentLine,
            {
              backgroundColor: accentColor,
              top: '18%',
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
              top: '26%',
              left: -width * 0.2,
              width: width * 1.4,
              transform: [{ rotate: '-14deg' }],
              opacity: 0.6,
            },
          ]}
        />
      </View>

      {/* Top hairline eyebrow */}
      <Animated.View
        style={[
          styles.topEyebrow,
          {
            opacity: fade,
            transform: [{ translateY: rise }],
          },
        ]}
      >
        <View
          style={[styles.hairline, { backgroundColor: theme.colors.border }]}
        />
        <Text
          style={[
            styles.eyebrowText,
            { color: theme.colors.textMuted },
          ]}
        >
          GHORE SHEBA · গৃহসেবা
        </Text>
        <View
          style={[styles.hairline, { backgroundColor: theme.colors.border }]}
        />
      </Animated.View>

      {/* Centered wordmark */}
      <Animated.View
        style={[
          styles.center,
          {
            opacity: fade,
            transform: [{ translateY: rise }],
          },
        ]}
      >
        <Image
          source={brandSymbol}
          style={styles.brandMark}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />

        <Text style={[styles.wordmarkPrimary, { color: theme.colors.text }]}>
          Ghore{' '}
          <Text
            style={[styles.wordmarkAccent, { color: theme.colors.primary }]}
          >
            Seba
          </Text>
        </Text>

        <Text style={[styles.bengaliMark, { color: theme.colors.textMuted }]}>
          ঘরে · সেবা
        </Text>

        <View
          style={[
            styles.underline,
            { backgroundColor: theme.colors.primary },
          ]}
        />

        <Text style={[styles.tagline, { color: theme.colors.textMuted }]}>
          {t('splash.loading')}
        </Text>
      </Animated.View>

      {/* Loading dots */}
      <Animated.View style={[styles.dotsRow, { opacity: fade }]}>
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: theme.colors.primary, opacity: dot1 },
          ]}
        />
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: theme.colors.primary, opacity: dot2 },
          ]}
        />
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: theme.colors.primary, opacity: dot3 },
          ]}
        />
      </Animated.View>

      {/* Bottom micro-copy */}
      <Animated.View
        style={[
          styles.footer,
          {
            opacity: fade,
          },
        ]}
      >
        <Text style={[styles.footerText, { color: theme.colors.textMuted }]}>
          {t('brand.footer')}
        </Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'space-between',
    paddingTop: 72,
    paddingBottom: 40,
  },
  accentLine: {
    position: 'absolute',
    height: 1,
  },
  topEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 12,
  },
  hairline: {
    width: 28,
    height: 1,
  },
  eyebrowText: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 2.4,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMark: {
    width: 120,
    height: 120,
    marginBottom: 20,
  },
  wordmarkPrimary: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 48,
  },
  wordmarkAccent: {
    fontStyle: 'italic',
    fontWeight: '800',
  },
  bengaliMark: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: '500',
    letterSpacing: 4,
  },
  underline: {
    marginTop: 20,
    width: 32,
    height: 2,
    borderRadius: 1,
  },
  tagline: {
    marginTop: 20,
    fontSize: 13.5,
    letterSpacing: 0.3,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 20,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 24,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 2.6,
  },
});
