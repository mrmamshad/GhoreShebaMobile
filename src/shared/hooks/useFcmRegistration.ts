import { useEffect, useRef } from 'react';

import {
  requestNotificationPermission,
  setupFcmHandlers,
  syncFcmTokenToBackend,
  type FcmHandlers,
  type FcmUserRole,
} from '../../services/notifications';
import { logger } from '@shared/lib';

/**
 * Hook that owns the FCM lifecycle for the app. Mounted once at the top of
 * the navigator tree for both Service Providers / Partners and Customers.
 *
 * Behaviour:
 *   - Once `enabled` is true and a valid `role` ('provider' | 'customer') is
 *     active, requests OS notification permission (Android 13+ runtime prompt
 *     / iOS APNs).
 *   - Fetches the FCM token and syncs it to the role's backend endpoint
 *     (`/provider/device-tokens` or `/customer/device-tokens`). Repeats
 *     automatically on `onTokenRefresh` and whenever the active role/userId
 *     changes.
 *   - Wires foreground / background / cold-start message handlers,
 *     forwarding to the caller's `handlers` object.
 */
interface UseFcmRegistrationArgs {
  enabled: boolean;
  role: FcmUserRole | null;
  userId?: number | string | null;
  handlers?: FcmHandlers;
}

export function useFcmRegistration({
  enabled,
  role,
  userId,
  handlers,
}: UseFcmRegistrationArgs) {
  // Keep a ref so re-renders don't re-run the effect just because the
  // caller inline-declared a fresh handler object each render.
  const handlersRef = useRef<FcmHandlers | undefined>(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    if (!enabled || !role) return;

    let disposed = false;
    let cleanup: (() => void) | null = null;

    (async () => {
      const granted = await requestNotificationPermission();
      if (disposed) return;
      if (granted) {
        await syncFcmTokenToBackend(role, userId);
      }
      if (disposed) return;
      // Wire up global listeners once, regardless of permission — the
      // OS may grant permission later from settings and messages can
      // still arrive as data-only payloads.
      cleanup = setupFcmHandlers(role, userId, {
        onForeground: msg => handlersRef.current?.onForeground?.(msg),
        onNotificationTap: msg => handlersRef.current?.onNotificationTap?.(msg),
      });
      logger.info('[fcm] registration flow completed', { role });
    })().catch(err => logger.warn('[fcm] registration flow failed', err));

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [enabled, role, userId]);
}
