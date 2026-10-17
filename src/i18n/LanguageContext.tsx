import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import i18n, { supportedLanguages, type SupportedLanguage } from './index';

const STORAGE_KEY = '@ghore_seba_language';

interface LanguageContextValue {
  language: SupportedLanguage;
  setLanguage: (next: SupportedLanguage) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  ready: boolean;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined,
);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<SupportedLanguage>('en');
  const [ready, setReady] = useState(false);

  // Hydrate persisted language on first mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (
          !cancelled &&
          stored &&
          (supportedLanguages as readonly string[]).includes(stored)
        ) {
          const next = stored as SupportedLanguage;
          setLanguageState(next);
          await i18n.changeLanguage(next);
        }
      } catch {
        // Ignore storage errors — fall back to default English.
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setLanguage = useCallback(async (next: SupportedLanguage) => {
    setLanguageState(next);
    try {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEY, next),
        i18n.changeLanguage(next),
      ]);
    } catch {
      // Best-effort — the in-memory switch still succeeded.
    }
  }, []);

  const toggleLanguage = useCallback(async () => {
    await setLanguage(language === 'en' ? 'bn' : 'en');
  }, [language, setLanguage]);

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage, ready }),
    [language, setLanguage, toggleLanguage, ready],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

/**
 * Fallback used when a component that calls `useLanguage` is rendered
 * outside of a `<LanguageProvider>` — typically during Fast Refresh
 * transitions where the new component mounts before the provider re-runs.
 * We degrade gracefully to English + no-op setters so the tree keeps
 * rendering, and the real provider takes over on the next full reload.
 */
const FALLBACK_LANGUAGE: LanguageContextValue = {
  language: 'en',
  setLanguage: async () => {},
  toggleLanguage: async () => {},
  ready: false,
};

export const useLanguage = (): LanguageContextValue => {
  const ctx = useContext(LanguageContext);
  return ctx ?? FALLBACK_LANGUAGE;
};
