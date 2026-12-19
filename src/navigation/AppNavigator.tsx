import React, { useCallback, useMemo, useRef } from 'react';
import { Alert, Platform } from 'react-native';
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
import { customerQueryKeys } from '@features/customer/hooks';
import { providerQueryKeys } from '@features/provider/hooks';
import { notificationQueryKeys } from '@features/notifications';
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
  const { user, isAuthenticated, isLoading, userKind } = useAuth();

  // Wire FCM for BOTH providers/partners and customers so assignment
  // notifications reach both ends of a booking.
  const fcmRole =
    isAuthenticated && (userKind === 'provider' || userKind === 'customer')
      ? userKind
      : null;

  const qc = useQueryClient();

  const navigateFromPush = useCallback(
    (msg: { data?: Record<string, string | object> | undefined }) => {
      const data = msg.data as Record<string, string> | undefined;
      const dataType = data?.type;
      const rawRequestId = Number(data?.service_request_id);
      const requestId =
        Number.isFinite(rawRequestId) && rawRequestId > 0 ? rawRequestId : null;

      if (
        dataType === 'assignment.pending' ||
        dataType === 'assignment.assigned'
      ) {
        qc.invalidateQueries({ queryKey: providerQueryKeys.all });
        if (!navigationRef.current?.isReady()) return;

        if (dataType === 'assignment.assigned' && requestId) {
          navigationRef.current.navigate('Provider', {
            screen: 'TodayTab',
            params: {
              screen: 'TaskDetail',
              params: { requestId },
            },
          } as never);
        } else {
          navigationRef.current.navigate('Provider', {
            screen: 'TodayTab',
          } as never);
        }
        return;
      }

      // Provider was removed from a shift or the admin cancelled their
      // assignment: the job is no longer openable, so
      // refresh caches and land on the notification list instead of TaskDetail.
      if (
        dataType === 'assignment.shift_removed' ||
        dataType === 'assignment.cancelled'
      ) {
        qc.invalidateQueries({ queryKey: providerQueryKeys.all });
        if (!navigationRef.current?.isReady()) return;
        navigationRef.current.navigate('Provider', {
          screen: 'TodayTab',
          params: { screen: 'Notifications' },
        } as never);
        return;
      }

      if (dataType === 'order.assigned' || dataType === 'order.accepted') {
        qc.invalidateQueries({ queryKey: customerQueryKeys.all });
        if (!navigationRef.current?.isReady()) return;

        if (requestId) {
          navigationRef.current.navigate('Customer', {
            screen: 'OrdersTab',
            params: {
              screen: 'OrderDetail',
              params: { requestId },
              // Keep MyOrders underneath so the detail opened from a push
              // has a back button to the order list.
              initial: false,
            },
          } as never);
        } else {
          navigationRef.current.navigate('Customer', {
            screen: 'OrdersTab',
          } as never);
        }
        return;
      }

      // Admin broadcast / generic system notification: open the in-app
      // Notification Centre for the active role.
      if (!navigationRef.current?.isReady()) return;

      if (fcmRole === 'provider') {
        navigationRef.current.navigate('Provider', {
          screen: 'TodayTab',
          params: { screen: 'Notifications' },
        } as never);
      } else if (fcmRole === 'customer') {
        navigationRef.current.navigate('Customer', {
          screen: 'DashboardTab',
          params: { screen: 'Notifications' },
        } as never);
      }
    },
    [navigationRef, qc, fcmRole],
  );

  const onNotificationTap = useCallback(
    (msg: { data?: Record<string, string | object> | undefined }) => {
      navigateFromPush(msg);
    },
    [navigateFromPush],
  );

  // Foreground push (app already open): invalidate relevant caches immediately
  // and surface an in-app alert so the user doesn't miss the assignment update.
  const onForegroundPush = useCallback(
    (msg: {
      notification?: { title?: string; body?: string };
      data?: Record<string, string | object> | undefined;
    }) => {
      const dataType = (msg.data as Record<string, string> | undefined)?.type;
      if (
        dataType === 'assignment.pending' ||
        dataType === 'assignment.assigned' ||
        dataType === 'assignment.shift_removed' ||
        dataType === 'assignment.cancelled'
      ) {
        qc.invalidateQueries({ queryKey: providerQueryKeys.all });
      } else if (
        dataType === 'order.assigned' ||
        dataType === 'order.accepted'
      ) {
        qc.invalidateQueries({ queryKey: customerQueryKeys.all });
      }

      // Any push may also have created an inbox row — refresh the bell
      // badge and the Notification Centre list in the foreground.
      qc.invalidateQueries({ queryKey: notificationQueryKeys.all });

      // On Android, setupFcmHandlers already posts a real heads-up system
      // notification (with sound & tray item) via NotificationSoundModule.
      // Keep the JS Alert fallback only for non-Android platforms (e.g. iOS).
      if (Platform.OS !== 'android') {
        const title = msg.notification?.title;
        const body = msg.notification?.body;
        if (title || body) {
          Alert.alert(title || 'Ghore Seba', body || '', [
            { text: 'বন্ধ করুন', style: 'cancel' },
            { text: 'দেখুন', onPress: () => navigateFromPush(msg) },
          ]);
        }
      }
    },
    [navigateFromPush, qc],
  );

  useFcmRegistration({
    enabled: Boolean(fcmRole),
    role: fcmRole,
    userId: user?.id ?? null,
    handlers: {
      onNotificationTap,
      onForeground: onForegroundPush,
    },
  });

  if (isLoading) {
    return null;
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
