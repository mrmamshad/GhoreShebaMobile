import AsyncStorage from '@react-native-async-storage/async-storage';

import { env } from '@app-config';

/**
 * Abstraction over the underlying token storage engine. We currently use
 * AsyncStorage but this indirection lets Phase 4 (Security) swap in a secure
 * storage backend (Keychain / Keystore) without touching call sites.
 */
export const tokenStorage = {
  key: env.tokenStorageKey,

  async get(): Promise<string | null> {
    return AsyncStorage.getItem(env.tokenStorageKey);
  },

  async set(token: string): Promise<void> {
    await AsyncStorage.setItem(env.tokenStorageKey, token);
  },

  async clear(): Promise<void> {
    await AsyncStorage.removeItem(env.tokenStorageKey);
  },

  async getValue(key: string): Promise<string | null> {
    return AsyncStorage.getItem(key);
  },

  async setValue(key: string, value: string): Promise<void> {
    await AsyncStorage.setItem(key, value);
  },

  async removeValue(key: string): Promise<void> {
    await AsyncStorage.removeItem(key);
  },
};

export type TokenStorage = typeof tokenStorage;
