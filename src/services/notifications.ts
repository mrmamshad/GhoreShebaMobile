import { PermissionsAndroid, Platform } from 'react-native';
import messaging, {
  type FirebaseMessagingTypes,
} from '@react-native-firebase/messaging';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { logger } from '@shared/lib';
import { providerApi } from '@features/provider/api';

/**
 * Storage key holding the FCM token we last successfully synced to the
 * backend. We compare on next boot so we only hit the API when the
 * token actually rotated (rare — only after app reinstall or explicit
 * `deleteToken`), keeping login flows fast and cheap.
 */
const LAST_SYNCED_TOKEN_KEY = 'fcm:lastSyncedToken';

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

    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;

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
 * Fetch the current FCM registration token from Firebase and — if it
 * changed — post it to the backend so the server can push to this
 * device. Silently no-ops on failure so a bad network doesn't block
 * login. Safe to call multiple times.
 */
export async function syncFcmTokenToBackend(): Promise<string | null> {
  try {
    const token = await messaging().getToken();
    if (!token) {
      logger.info('[fcm] no token yet (device may still be registering)');
      return null;
    }

    const last = await AsyncStorage.getItem(LAST_SYNCED_TOKEN_KEY);
    if (last === token) {
      // Already synced this exact token — save a network call.
      return token;
    }

    await providerApi.registerDeviceToken(token, Platform.OS);
    await AsyncStorage.setItem(LAST_SYNCED_TOKEN_KEY, token);
    logger.info('[fcm] token synced to backend');
    return token;
  } catch (err) {
    logger.warn('[fcm] token sync failed', err);
    return null;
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

export function setupFcmHandlers(handlers: FcmHandlers = {}): () => void {
  const unsubOnMessage = messaging().onMessage(async remoteMessage => {
    logger.info('[fcm] foreground message', remoteMessage.data);
    handlers.onForeground?.(remoteMessage);
  });

  const unsubOnTokenRefresh = messaging().onTokenRefresh(async token => {
    logger.info('[fcm] token refreshed, resyncing');
    await AsyncStorage.removeItem(LAST_SYNCED_TOKEN_KEY);
    await syncFcmTokenToBackend();
    // Log to swallow the token param for the linter and to help debug.
    logger.info('[fcm] resync complete', token.slice(0, 8) + '...');
  });

  const unsubOnOpen = messaging().onNotificationOpenedApp(remoteMessage => {
    logger.info('[fcm] user tapped push (bg)', remoteMessage.data);
    handlers.onNotificationTap?.(remoteMessage);
  });

  // Cold-start case — check once after handlers are set up.
  messaging()
    .getInitialNotification()
    .then(remoteMessage => {
      if (remoteMessage) {
        logger.info('[fcm] user tapped push (cold)', remoteMessage.data);
        handlers.onNotificationTap?.(remoteMessage);
      }
    })
    .catch(err => logger.warn('[fcm] getInitialNotification failed', err));

  return () => {
    unsubOnMessage();
    unsubOnTokenRefresh();
    unsubOnOpen();
  };
}
