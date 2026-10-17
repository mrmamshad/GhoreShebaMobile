import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorBoundary } from '@app/ErrorBoundary';
import { AuthProvider } from '@features/auth/context';
// Side-effect: initialises the i18next singleton. Must be imported before
// anything that calls `useTranslation`.
import '@i18n';
import { LanguageProvider } from '@i18n/LanguageContext';
import { sessionEvents } from '@shared/api';
import { ThemeProvider } from '@shared/theme';

interface AppProvidersProps {
  children: React.ReactNode;
}

export const AppProviders: React.FC<AppProvidersProps> = ({ children }) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (failureCount, error: unknown) => {
              const status = (error as { response?: { status?: number } })
                ?.response?.status;

              if (status === 401 || status === 403 || status === 404) {
                return false;
              }

              return failureCount < 2;
            },
            // Consider data fresh for 30s so screen re-mounts (e.g. tab
            // switches, back navigation) render the cached result
            // instantly instead of showing a spinner and re-fetching.
            staleTime: 30_000,
            // Keep query results in memory for 10 minutes after they're
            // unused. Combined with staleTime this means going back to a
            // previously-visited screen feels instant instead of flashing
            // a loader.
            gcTime: 10 * 60_000,
            refetchOnWindowFocus: false,
            // Cheap defense: don't spam network on app-resume; the
            // 30s staleTime already gates the actual refetch.
            refetchOnReconnect: 'always',
          },
          mutations: {
            retry: false,
          },
        },
      }),
  );

  useEffect(() => {
    return sessionEvents.onSessionExpired(() => {
      queryClient.clear();
    });
  }, [queryClient]);

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <LanguageProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>{children}</AuthProvider>
            </QueryClientProvider>
          </LanguageProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
};
