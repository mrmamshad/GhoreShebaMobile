import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTIFICATIONS_KEY = '@ghore_sheba_notifications_enabled';

/**
 * Persistent app-level settings that live outside of any single screen.
 *
 * Currently exposes the notifications toggle only; theme lives in
 * ThemeProvider because it needs to drive rendering globally.
 */
export const useNotificationsEnabled = () => {
  const [enabled, setEnabledState] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(NOTIFICATIONS_KEY);
        if (!cancelled && stored !== null) {
          setEnabledState(stored === 'true');
        }
      } catch {
        // Non-fatal — fall back to default.
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next);
    AsyncStorage.setItem(NOTIFICATIONS_KEY, next ? 'true' : 'false').catch(
      () => {
        // Non-fatal.
      },
    );
  }, []);

  return { enabled, setEnabled, ready };
};
