/**
 * @format
 */

import { AppRegistry } from 'react-native';
import {
  getMessaging,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';

import App from './App';
import { name as appName } from './app.json';

// Register the FCM background handler at the JS module root before we
// mount the app. When the OS wakes the app briefly to process a
// background push, only this handler is invoked (React isn't
// mounted). Keep it side-effect-free — the actual notification banner
// is drawn by the OS from the `notification` field of the payload.
setBackgroundMessageHandler(getMessaging(), async remoteMessage => {
  // Nothing to do — we let FCM display the notification. Handlers for
  // acting on the tap live in src/services/notifications.ts and fire
  // once the user opens the app.
  console.log('[fcm-bg] received', remoteMessage?.messageId);
});

AppRegistry.registerComponent(appName, () => App);
