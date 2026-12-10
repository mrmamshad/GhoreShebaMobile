import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  LoginScreen,
  PendingVerificationScreen,
  RegisterCustomerScreen,
  RegisterProviderScreen,
  RegisterRoleConfirmScreen,
} from '@features/auth/screens';

import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export const AuthStack: React.FC = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Login" component={LoginScreen} />
    <Stack.Screen
      name="RegisterRoleConfirm"
      component={RegisterRoleConfirmScreen}
      options={{ animation: 'slide_from_right' }}
    />
    <Stack.Screen
      name="RegisterProvider"
      component={RegisterProviderScreen}
      options={{ animation: 'slide_from_right' }}
    />
    <Stack.Screen
      name="RegisterCustomer"
      component={RegisterCustomerScreen}
      options={{ animation: 'slide_from_right' }}
    />
    <Stack.Screen
      name="PendingVerification"
      component={PendingVerificationScreen}
      // Fade so the transition from register→pending feels like a
      // confirmation, not a forward-navigation.
      options={{ animation: 'fade', gestureEnabled: false }}
    />
  </Stack.Navigator>
);
