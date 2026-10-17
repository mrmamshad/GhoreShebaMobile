import React, { useCallback, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@features/auth/context';
import { useTheme } from '@shared/theme';

import { Button } from './Button';

/**
 * Emergency (SOS) floating action button.
 *
 * Mounted once at the app root so it overlays every authenticated screen —
 * customer and provider navigators alike. Pressing it confirms the intent,
 * then opens the phone dialer pre-filled with Bangladesh's emergency number
 * (999). `tel:` never auto-dials, so a false tap cannot place a real call.
 *
 * Renders `null` when logged out (login/registration screens have no button).
 */
export const SosButton: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const insets = useSafeAreaInsets();

  const [visible, setVisible] = useState(false);

  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);

  const callEmergency = useCallback(() => {
    close();
    Linking.openURL('tel:999').catch(() => {
      // Dialer unavailable (e.g. tablet / simulator) — nothing else to do;
      // the modal is already dismissed and the user still sees the number.
    });
  }, [close]);

  // Not signed in → no SOS layer on auth screens.
  if (!isAuthenticated) {
    return null;
  }

  // Sit the FAB above the bottom tab bar instead of inside it. The tab bar
  // is 56 + its own bottom inset (see the tab navigators: bottomInset =
  // max(insets.bottom, platformFloor) + 6), so we clear that + a gap.
  const tabBarHeight =
    56 + Math.max(insets.bottom, Platform.OS === 'android' ? 20 : 12) + 6;
  const bottomOffset = tabBarHeight + 12;

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={t('sos.fabLabel')}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: theme.colors.danger,
            bottom: bottomOffset,
            ...theme.elevation.lg,
          },
          pressed && styles.fabPressed,
        ]}
      >
        <Text style={styles.fabText}>SOS</Text>
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={close}
        statusBarTranslucent
      >
        <View
          style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
        >
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surface,
                borderRadius: theme.radius.xl,
              },
            ]}
          >
            <Text style={[styles.title, { color: theme.colors.danger }]}>
              {t('sos.title')}
            </Text>
            <Text style={[styles.message, { color: theme.colors.text }]}>
              {t('sos.message')}
            </Text>

            <View style={styles.actions}>
              <View style={styles.actionButton}>
                <Button
                  title={t('sos.cancel')}
                  variant="secondary"
                  size="md"
                  onPress={close}
                />
              </View>
              <View style={styles.actionButton}>
                <Button
                  title={t('sos.call')}
                  variant="danger"
                  size="md"
                  onPress={callEmergency}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    pointerEvents: 'box-none',
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  sheet: {
    padding: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
});
