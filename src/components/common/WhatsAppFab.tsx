import React, { useCallback, useEffect, useRef } from 'react';
import {
  Alert,
  AppState,
  AppStateStatus,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { env } from '@app-config';
import { useCompanySettings } from '@shared/hooks';

const whatsappIcon = require('../../../assets/dashboard/whatsapp.png');

/**
 * Global floating WhatsApp support button.
 *
 * Mounted once in AppRoutes so it is reachable from every authenticated
 * screen for BOTH customer and provider accounts (the provider tab set
 * has no Dashboard, so a dashboard-only button was invisible to them).
 *
 * Sits in the bottom-LEFT corner — the bottom-right is reserved for the
 * SOS emergency button, so the two never overlap.
 *
 * The support number is fetched from the web panel's Company Settings via
 * `useCompanySettings`; there is no hardcoded fallback, so updating the
 * number in the web panel instantly changes what the app dials. Renders
 * nothing until a non-empty number is available. Uses the wa.me web link
 * so tapping it falls back to a browser tab when WhatsApp isn't installed.
 */
export const WhatsAppFab: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { whatsappNumber, refetch } = useCompanySettings();

  // Re-pull the number whenever the app returns to the foreground so a
  // change made in the web panel shows up without a full app restart.
  const appState = useRef(AppState.currentState);
  useEffect(() => {
    const sub = AppState.addEventListener(
      'change',
      (next: AppStateStatus) => {
        if (
          appState.current.match(/inactive|background/) &&
          next === 'active'
        ) {
          refetch();
        }
        appState.current = next;
      },
    );
    return () => sub.remove();
  }, [refetch]);

  const openWhatsApp = useCallback(() => {
    if (!whatsappNumber) return;
    const text = encodeURIComponent(
      `Hello ${env.appName}, I need some help.`,
    );
    Linking.openURL(`https://wa.me/${whatsappNumber}?text=${text}`).catch(() =>
      Alert.alert('Unable to open WhatsApp'),
    );
  }, [whatsappNumber]);

  if (!whatsappNumber) {
    return null;
  }

  // Same above-tab-bar offset as the SOS button (bottom-right) so the
  // two FABs line up horizontally.
  const tabBarHeight =
    56 + Math.max(insets.bottom, Platform.OS === 'android' ? 20 : 12) + 6;
  const bottomOffset = tabBarHeight + 12;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Chat with us on WhatsApp"
      onPress={openWhatsApp}
      style={({ pressed }) => [
        styles.fab,
        {
          bottom: bottomOffset,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.95 : 1 }],
        },
      ]}
    >
      {/*
        The asset already IS a green WhatsApp badge (green circle + white
        glyph), so the FAB itself is transparent — no second green layer.
        The image fills the whole 56×56 touch target so the badge reads
        big and crisp instead of floating inside a coloured pill.
      */}
      <Image
        source={whatsappIcon}
        style={styles.icon}
        resizeMode="contain"
        accessibilityLabel=""
      />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    left: 20,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    // Soft floating shadow so the FAB reads as raised above the content.
    // Rendered on the Pressable (not the image) so the badge's own round
    // shape casts the shadow correctly.
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  // Fill the entire FAB so the green badge is the button.
  icon: { width: 56, height: 56 },
});
