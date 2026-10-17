import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './translations/en.json';
import bn from './translations/bn.json';

export const supportedLanguages = ['en', 'bn'] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];

export const languageNames: Record<SupportedLanguage, string> = {
  en: 'English',
  bn: 'বাংলা',
};

/**
 * i18next singleton. We initialise synchronously with English so that any
 * component reading translations before the persisted preference has been
 * hydrated still gets sensible copy. `LanguageProvider` then swaps the
 * language once AsyncStorage returns.
 */
i18n
  .use(initReactI18next)
  .init({
    compatibilityJSON: 'v4',
    fallbackLng: 'en',
    lng: 'en',
    resources: {
      en: { translation: en },
      bn: { translation: bn },
    },
    interpolation: {
      // React already escapes for us.
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

export default i18n;
