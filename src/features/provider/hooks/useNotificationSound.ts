import { NativeModules, Platform } from 'react-native';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

/**
 * Reports whether the app's push-notification channel ("new_assignments")
 * currently plays sound, by reading the channel state via the
 * NotificationSound native module.
 *
 * Android does not let the app change an existing channel's sound — the
 * user owns that setting in the OS — so this hook only *reads* the state
 * (so the UI can nag when sound is off) and offers
 * `openNotificationSettings` to jump the user straight to the right
 * system screen with one tap.
 *
 * Non-Android platforms and devices without the native module fail open
 * to `true` so the banner never shows when it can't be sure.
 */
export function useNotificationSound() {
  const [soundEnabled, setSoundEnabled] = useState<boolean | null>(null);
  const checkingRef = useRef(false);

  const check = useCallback(async () => {
    if (Platform.OS !== 'android') return;
    const module = NativeModules.NotificationSound as
      | { isSoundEnabled?: (cb: (v: boolean) => void) => void }
      | undefined;
    if (!module?.isSoundEnabled || checkingRef.current) return;
    checkingRef.current = true;
    try {
      const enabled = await new Promise<boolean>(resolve =>
        module.isSoundEnabled!(resolve),
      );
      setSoundEnabled(enabled);
    } catch {
      // Fail open — never nag on a platform/device we can't inspect.
      setSoundEnabled(true);
    } finally {
      checkingRef.current = false;
    }
  }, []);

  // Check on every screen focus so the banner disappears the moment the
  // user returns from the OS settings after enabling sound.
  useFocusEffect(
    useCallback(() => {
      check();
    }, [check]),
  );

  return {
    soundEnabled,
    openNotificationSettings: useCallback(() => {
      if (Platform.OS !== 'android') return;
      const module = NativeModules.NotificationSound as
        | { openNotificationSettings?: () => void }
        | undefined;
      module?.openNotificationSettings?.();
    }, []),
  };
}
