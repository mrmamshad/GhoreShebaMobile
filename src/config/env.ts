/**
 * Environment configuration for the mobile app.
 *
 * -----------------------------------------------------------------------
 * How the base URL is chosen
 * -----------------------------------------------------------------------
 *
 * React Native exposes a global `__DEV__` flag that is:
 *   - true  when the JS bundle is served from Metro   (i.e. `npm run android`)
 *   - false when bundled into a release APK / IPA     (i.e. `assembleRelease`)
 *
 * Release / production builds ALWAYS point at:
 *   https://app.ghoreseba.com/api
 *
 * Debug / development builds point at the local Laravel server
 * (`php artisan serve --host=0.0.0.0 --port=8000`) using the correct host
 * depending on where the app is running:
 *
 *   - Android emulator  -> 10.0.2.2     (special alias for the host machine)
 *   - iOS simulator     -> localhost
 *   - Physical device   -> laptop's LAN IP (both must be on same Wi-Fi)
 *
 * The `USE_LAN_IP_FOR_DEVICE` toggle only affects DEBUG builds; it is
 * completely ignored in release builds because the isDev branch short-circuits
 * before it is consulted.
 */

import { Platform } from 'react-native';

const isDev = __DEV__;

// ---------------------------------------------------------------------------
// Production
// ---------------------------------------------------------------------------
const PROD_API_BASE_URL = 'https://app.ghoreseba.com/api';

// ---------------------------------------------------------------------------
// Local development
// ---------------------------------------------------------------------------
// Laptop's LAN IP where `php artisan serve --host=0.0.0.0 --port=8000` runs.
// Update if your laptop's Wi-Fi IP changes, then also update the cleartext
// exception in:
//   - android/app/src/main/res/xml/network_security_config.xml
//   - ios/GhoreShebaMobile/Info.plist
const LAN_HOST = '127.0.0.1';
const LOCAL_PORT = 8000;

// Set to `true` when testing on a real phone (which can't reach 10.0.2.2 or
// localhost). Only consulted in dev builds — release builds ignore this.
const USE_LAN_IP_FOR_DEVICE = true;

function resolveLocalHost(): string {
  if (USE_LAN_IP_FOR_DEVICE) {
    return LAN_HOST;
  }

  if (Platform.OS === 'android') {
    return '10.0.2.2';
  }

  return 'localhost';
}

const LOCAL_API_BASE_URL = `http://${resolveLocalHost()}:${LOCAL_PORT}/api`;

// ---------------------------------------------------------------------------
// Chosen base URL
// ---------------------------------------------------------------------------
// Debug and release builds both use production for now (testing against the
// live server). Set USE_LOCAL_API_IN_DEBUG to true to point debug builds at
// the local Laravel server again.
const USE_LOCAL_API_IN_DEBUG = false;

const apiBaseUrl =
  isDev && USE_LOCAL_API_IN_DEBUG ? LOCAL_API_BASE_URL : PROD_API_BASE_URL;

export const env = {
  isDev,
  apiBaseUrl,
  apiTimeoutMs: 15_000,
  tokenStorageKey: '@ghore_sheba_token',
  appName: 'Ghore Seba',
  /**
   * Bump this in lockstep with the Android `versionName` in
   * `android/app/build.gradle` (and the iOS marketing version). The mobile
   * app sends this value with every T&C acceptance so admins can audit
   * which release the user agreed on.
   */
  appVersion: '1.19.5',
  // NOTE: The WhatsApp support number is no longer configured here. It is
  // fetched at runtime from the web panel's Company Settings via the
  // `/company-settings` endpoint (see `companyApi` / `useCompanySettings`),
  // so admins can update it without shipping a new build.
} as const;

export type AppEnv = typeof env;
