import React, { createContext, useContext, useMemo } from 'react';

import { lightTheme } from './tokens';
import type { Theme, ThemeName } from './tokens';

/**
 * Theme preference type is preserved for API compatibility with existing
 * call sites, but the app is now light-only. `setPreference` and `toggle`
 * are intentionally no-ops and `preference`/`isDark` are constants.
 */
export type ThemePreference = 'system' | ThemeName;

interface ThemeContextValue {
  theme: Theme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  toggle: () => void;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  initialPreference?: ThemePreference;
}

const noop = () => {
  // Dark mode has been removed from the app — the theme is fixed to light.
};

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: lightTheme,
      preference: 'light',
      setPreference: noop,
      toggle: noop,
      isDark: false,
    }),
    [],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }

  return context;
};
