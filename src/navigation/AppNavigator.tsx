import React, { useCallback, useMemo, useRef } from 'react';
import {
  DefaultTheme as NavLightTheme,
  NavigationContainer,
  type NavigationContainerRef,
} from '@react-navigation/native';
import type { Theme as NavigationTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useQueryClient } from '@tanstack/react-query';

import { WhatsAppFab } from '@components/common';
import { useAuth } from '@features/auth';
import { TermsConditionsModal } from '@features/auth/components';
import { providerQueryKeys } from '@features/provider/hooks';
import { SplashScreen } from '@screens/SplashScreen';
import { useFcmRegistration } from '@shared/hooks';
import { useTheme } from '@shared/theme';

import { AuthStack } from './AuthStack';
import { CustomerTabNavigator } from './CustomerTabNavigator';
import { ProviderTabNavigator } from './ProviderTabNavigator';
import type { RootNavigatorParamList } from './types';

const RootStack = createNativeStackNavigator<RootNavigatorParamList>();

interface AppRoutesProps {
  navigationRef: React.RefObject<NavigationContainerRef<RootNavigatorParamList> | null>;
}

const AppRoutes: React.FC<AppRoutesProps> = ({ navigationRef }) => {
  const { isAuthenticated, isLoading, userKind } = useAuth();

  // Only wire FCM for providers — customers don't receive push traffic
  // today. The hook itself no-ops when `enabled=false`.
  const isProvider = isAuthenticated && userKind === 'provider';

  const qc = useQueryClient();

  const onNotificationTap = useCallback(
    (msg: { data?: Record<string, string | object> | undefined }) => {
      // Deep-link: an admin push about a new assignment should land the
      // provider on the Today tab where the Accept/Reject card is one
      // tap away. The payload's `type` tells us the intent.
      const dataType = (msg.data as Record<string, string> | undefined)?.type;
      if (!navigationRef.current?.isReady()) return;
      if (dataType === 'assignment.pending') {
        // Invalidate ALL provider task caches (today / jobs list /
        // schedule / individual task detail) so the screen the user
        // lands on shows the new assignment immediately instead of
        // stale data from before the push arrived. Without this the
        // provider had to pull-to-refresh manually after tapping the
        // notification.
        qc.invalidateQueries({ queryKey: providerQueryKeys.all });

        navigationRef.current.navigate('Provider', {
          screen: 'TodayTab',
        } as never);
      }
    },
    [navigationRef, qc],
  );

  // Foreground push (app already open) also carries `type` so we can
  // invalidate the same caches — that way the provider sees the new
  // job appear in-place, without needing to tap the OS-level banner.
  const onForegroundPush = useCallback(
    (msg: { data?: Record<string, string | object> | undefined }) => {
      const dataType = (msg.data as Record<string, string> | undefined)?.type;
      if (dataType === 'assignment.pending') {
        qc.invalidateQueries({ queryKey: providerQueryKeys.all });
      }
    },
    [qc],
  );

  useFcmRegistration({
    enabled: isProvider,
    handlers: {
      onNotificationTap,
      onForeground: onForegroundPush,
    },
  });

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          <RootStack.Screen name="Auth" component={AuthStack} />
        ) : userKind === 'customer' ? (
          <RootStack.Screen name="Customer" component={CustomerTabNavigator} />
        ) : userKind === 'provider' ? (
          <RootStack.Screen name="Provider" component={ProviderTabNavigator} />
        ) : (
          // Any other `userKind` (e.g. `staff` for company / admin
          // accounts) is intentionally *not* handled here. AuthContext
          // rejects those sessions before they reach this point, so if
          // we somehow land here we fall back to the auth stack rather
          // than exposing the retired company dashboard.
          <RootStack.Screen name="Auth" component={AuthStack} />
        )}
      </RootStack.Navigator>

      {/*
        Global floating WhatsApp support button — visible for both
        customer and provider accounts on every authenticated screen
        (the provider tab set has no Dashboard). Invisible when the
        support number is not configured.
      */}
      {isAuthenticated ? <WhatsAppFab /> : null}

      {/*
        Terms & Conditions modal. Rendered as a sibling to the navigator so
        it overlays every authenticated screen. The modal itself reads
        `pendingTerms` from AuthContext and is invisible when null, so it
        costs nothing to mount unconditionally.
      */}
      <TermsConditionsModal />
    </>
  );
};

export const AppNavigator: React.FC = () => {
  const { theme } = useTheme();
  // Held so useFcmRegistration's tap handler can navigate imperatively
  // when a push is tapped while the app is backgrounded / killed.
  const navigationRef =
    useRef<NavigationContainerRef<RootNavigatorParamList> | null>(null);

  const navigationTheme = useMemo<NavigationTheme>(() => {
    // App is light-only.
    return {
      ...NavLightTheme,
      colors: {
        ...NavLightTheme.colors,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
        primary: theme.colors.primary,
        notification: theme.colors.danger,
      },
    };
  }, [theme]);

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme}>
      <AppRoutes navigationRef={navigationRef} />
    </NavigationContainer>
  );
};
