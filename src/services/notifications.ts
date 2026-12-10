import {
  DeviceEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import {
  AuthorizationStatus,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
  type FirebaseMessagingTypes,
} from '@react-native-firebase/messaging';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { logger } from '@shared/lib';
import { customerApi } from '@features/customer/api';
import { providerApi } from '@features/provider/api';

export type FcmUserRole = 'provider' | 'customer';

/**
 * Storage key holding the last successfully synced `<role>:<userId>:<token>`
 * binding. Including role and userId ensures switching accounts or switching
 * between Customer and Provider on the same physical phone always re-syncs
 * the FCM token to the active account on the backend.
 */
const LAST_SYNCED_TOKEN_KEY = 'fcm:lastSyncedBinding';

/**
 * Ask the OS for permission to display notifications. On Android 13+
 * this triggers the POST_NOTIFICATIONS runtime prompt; on older
 * Androids the permission is granted at install time and this is a
 * no-op. On iOS this calls into APNs.
 *
 * We do NOT block app startup on permission — a rejected prompt just
 * means the user won't see banners, but silent data messages still
 * work and the app still shows in-app UI.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      // React Native's PermissionsAndroid wraps ActivityCompat, which
      // is the correct API for POST_NOTIFICATIONS on API 33+.
      const granted = await PermissionsAndroid.request(
        // The literal string is required because RN < 0.72 doesn't
        // ship the constant, and typing it here keeps the file portable.
        'android.permission.POST_NOTIFICATIONS' as never,
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        logger.info('[fcm] notifications permission denied by user');
        return false;
      }
    }

    const authStatus = await requestPermission(getMessaging());
    const enabled =
      authStatus === AuthorizationStatus.AUTHORIZED ||
      authStatus === AuthorizationStatus.PROVISIONAL;

    if (!enabled) {
      logger.info('[fcm] user disabled notifications in OS settings');
    }
    return enabled;
  } catch (err) {
    logger.warn('[fcm] requestNotificationPermission failed', err);
    return false;
  }
}

/**
 * Fetch the current FCM registration token from Firebase and — if the
 * `<role>:<userId>:<token>` binding changed — post it to the backend so the
 * server can push to this device. Silently no-ops on failure so a bad network
 * doesn't block login. Safe to call multiple times.
 */
export async function syncFcmTokenToBackend(
  role: FcmUserRole,
  userId?: number | string | null,
): Promise<string | null> {
  try {
    const token = await getToken(getMessaging());
    if (!token) {
      logger.info('[fcm] no token yet (device may still be registering)');
      return null;
    }

    const binding = `${role}:${userId ?? 'unknown'}:${token}`;
    const last = await AsyncStorage.getItem(LAST_SYNCED_TOKEN_KEY);
    if (last === binding) {
      // Already synced this exact account + token — save a network call.
      return token;
    }

    if (role === 'customer') {
      await customerApi.registerDeviceToken(token, Platform.OS);
    } else {
      await providerApi.registerDeviceToken(token, Platform.OS);
    }

    await AsyncStorage.setItem(LAST_SYNCED_TOKEN_KEY, binding);
    logger.info('[fcm] token synced to backend', { role });
    return token;
  } catch (err) {
    logger.warn('[fcm] token sync failed', err);
    return null;
  }
}

/**
 * Best-effort unlink on logout: removes the token binding on the backend and
 * clears the local sync cache so the next signed-in user always re-registers.
 */
export async function clearFcmTokenRegistration(
  role?: FcmUserRole | null,
): Promise<void> {
  try {
    const token = await getToken(getMessaging());
    if (token && role) {
      if (role === 'customer') {
        await customerApi.unregisterDeviceToken(token);
      } else {
        await providerApi.unregisterDeviceToken(token);
      }
    }
  } catch (err) {
    logger.warn('[fcm] token unregister failed', err);
  } finally {
    await AsyncStorage.removeItem(LAST_SYNCED_TOKEN_KEY).catch(() => {});
  }
}

/**
 * Wire up global FCM handlers. Call once at app startup. Returns an
 * unsubscribe function that removes the handlers (used only in tests /
 * dev-time HMR).
 *
 * Handlers set up:
 *   - onMessage: foreground push — RN doesn't show banners for these
 *     automatically, so we log + hand off to `onForeground` for the
 *     caller to (optionally) show an in-app toast.
 *   - onNotificationOpenedApp: user tapped a push while the app was
 *     backgrounded (not killed).
 *   - getInitialNotification: user tapped a push that cold-started the
 *     app from a killed state; check this once at boot.
 *   - onTokenRefresh: the FCM token rotated (device reset, reinstall);
 *     re-sync to the backend.
 */
export interface FcmHandlers {
  onForeground?: (
    message: FirebaseMessagingTypes.RemoteMessage,
  ) => void;
  onNotificationTap?: (
    message: FirebaseMessagingTypes.RemoteMessage,
  ) => void;
}

/**
 * Display a real OS-level heads-up notification + sound when an FCM message
 * arrives while the app is open in the foreground (FCM suppresses system
 * banners in foreground by default).
 */
export function displayForegroundNotification(
  remoteMessage: FirebaseMessagingTypes.RemoteMessage,
): boolean {
  if (Platform.OS !== 'android') return false;
  const nativeMod = NativeModules.NotificationSound as
    | {
        showLocalNotification?: (
          title: string,
          body: string,
          dataJson?: string,
        ) => void;
      }
    | undefined;
  if (!nativeMod?.showLocalNotification) return false;

  const title = remoteMessage.notification?.title || 'Ghore Seba';
  const body = remoteMessage.notification?.body || '';
  if (!body && !remoteMessage.notification?.title) return false;

  try {
    nativeMod.showLocalNotification(
      title,
      body,
      JSON.stringify(remoteMessage.data ?? {}),
    );
    return true;
  } catch (err) {
    logger.warn('[fcm] showLocalNotification failed', err);
    return false;
  }
}

export function setupFcmHandlers(
  role: FcmUserRole,
  userId?: number | string | null,
  handlers: FcmHandlers = {},
): () => void {
  const unsubOnMessage = onMessage(getMessaging(), async remoteMessage => {
    logger.info('[fcm] foreground message', remoteMessage.data);
    displayForegroundNotification(remoteMessage);
    handlers.onForeground?.(remoteMessage);
  });

  const localTapSub = DeviceEventEmitter.addListener(
    'localNotificationTapped',
    (dataJson: string) => {
      try {
        const parsed = dataJson ? JSON.parse(dataJson) : {};
        logger.info('[fcm] user tapped foreground notification', parsed);
        handlers.onNotificationTap?.({
          data: parsed,
        } as FirebaseMessagingTypes.RemoteMessage);
      } catch (err) {
        logger.warn('[fcm] failed to parse foreground notification tap', err);
      }
    },
  );

  const unsubOnTokenRefresh = onTokenRefresh(getMessaging(), async token => {
    logger.info('[fcm] token refreshed, resyncing');
    await AsyncStorage.removeItem(LAST_SYNCED_TOKEN_KEY);
    await syncFcmTokenToBackend(role, userId);
    // Log to swallow the token param for the linter and to help debug.
    logger.info('[fcm] resync complete', token.slice(0, 8) + '...');
  });

  const unsubOnOpen = onNotificationOpenedApp(getMessaging(), remoteMessage => {
    logger.info('[fcm] user tapped push (bg)', remoteMessage.data);
    handlers.onNotificationTap?.(remoteMessage);
  });

  // Cold-start case — check once after handlers are set up.
  getInitialNotification(getMessaging())
    .then(remoteMessage => {
      if (remoteMessage) {
        logger.info('[fcm] user tapped push (cold)', remoteMessage.data);
        handlers.onNotificationTap?.(remoteMessage);
      }
    })
    .catch(err => logger.warn('[fcm] getInitialNotification failed', err));

  return () => {
    unsubOnMessage();
    localTapSub.remove();
    unsubOnTokenRefresh();
    unsubOnOpen();
  };
}
