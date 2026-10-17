import { useEffect, useRef } from 'react';

import {
  requestNotificationPermission,
  setupFcmHandlers,
  syncFcmTokenToBackend,
  type FcmHandlers,
} from '../../services/notifications';
import { logger } from '@shared/lib';

/**
 * Hook that owns the FCM lifecycle for the app. Meant to be mounted
 * once at the top of the component tree, gated on the user's role so
 * we only ask providers for notification permission (customers don't
 * receive any push traffic today).
 *
 * Behaviour:
 *   - Once `enabled` flips true, requests OS permission (Android 13+
 *     shows the runtime prompt; iOS calls APNs).
 *   - On success, fetches the FCM token and syncs it to the backend
 *     via `providerApi.registerDeviceToken`. Repeats automatically on
 *     `onTokenRefresh`.
 *   - Wires foreground / background / cold-start message handlers,
 *     forwarding to the caller's `handlers` object.
 *
 * Not-a-goal: showing the actual banner while the app is foregrounded.
 * FCM suppresses foreground notifications by design; the caller may
 * choose to show a Toast in `handlers.onForeground` if desired.
 */
interface UseFcmRegistrationArgs {
  enabled: boolean;
  handlers?: FcmHandlers;
}

export function useFcmRegistration({
  enabled,
  handlers,
}: UseFcmRegistrationArgs) {
  // Keep a ref so re-renders don't re-run the effect just because the
  // caller inline-declared a fresh handler object each render.
  const handlersRef = useRef<FcmHandlers | undefined>(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    if (!enabled) return;

    let disposed = false;
    let cleanup: (() => void) | null = null;

    (async () => {
      const granted = await requestNotificationPermission();
      if (disposed) return;
      if (granted) {
        await syncFcmTokenToBackend();
      }
      if (disposed) return;
      // Wire up global listeners once, regardless of permission — the
      // OS may grant permission later from settings and messages can
      // still arrive as data-only payloads.
      cleanup = setupFcmHandlers({
        onForeground: msg => handlersRef.current?.onForeground?.(msg),
        onNotificationTap: msg => handlersRef.current?.onNotificationTap?.(msg),
      });
      logger.info('[fcm] registration flow completed');
    })().catch(err => logger.warn('[fcm] registration flow failed', err));

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [enabled]);
}
