import React from 'react';
import { Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBarIcon, type TabIconName } from '@components/common';
import { BookPackageScreen } from '@features/customer/screens/BookPackageScreen';
import { BrowsePackagesScreen } from '@features/customer/screens/BrowsePackagesScreen';
import { ChangePasswordScreen } from '@features/customer/screens/ChangePasswordScreen';
import { CustomerProfileScreen } from '@features/customer/screens/CustomerProfileScreen';
import { EditProfileScreen } from '@features/customer/screens/EditProfileScreen';
import { MyOrdersScreen } from '@features/customer/screens/MyOrdersScreen';
import { OrderDetailScreen } from '@features/customer/screens/OrderDetailScreen';
import { PaymentScreen } from '@features/customer/screens/PaymentScreen';
import { ServiceRecordScreen } from '@features/customer/screens/ServiceRecordScreen';
import { PackageDetailScreen } from '@features/customer/screens/PackageDetailScreen';
import { ProviderProfileScreen } from '@features/customer/screens/ProviderProfileScreen';
import { SettingsScreen } from '@features/customer/screens/SettingsScreen';
import { WriteReviewScreen } from '@features/customer/screens/WriteReviewScreen';
import { AboutUsScreen } from '@features/dashboard/screens/AboutUsScreen';
import { DashboardScreen } from '@features/dashboard/screens/DashboardScreen';
import { RateUsScreen } from '@features/dashboard/screens/RateUsScreen';
import { NotificationsScreen } from '@features/notifications';
import { useTheme } from '@shared/theme';

import type {
  CustomerBrowseStackParamList,
  CustomerDashboardStackParamList,
  CustomerOrdersStackParamList,
  CustomerProfileStackParamList,
  CustomerTabParamList,
} from './types';

const Tab = createBottomTabNavigator<CustomerTabParamList>();
const DashboardStack =
  createNativeStackNavigator<CustomerDashboardStackParamList>();
const BrowseStack = createNativeStackNavigator<CustomerBrowseStackParamList>();
const OrdersStack = createNativeStackNavigator<CustomerOrdersStackParamList>();
const ProfileStack =
  createNativeStackNavigator<CustomerProfileStackParamList>();

const iconRenderer =
  (name: TabIconName) =>
  ({ focused, color }: { focused: boolean; color: string }) =>
    <TabBarIcon name={name} focused={focused} color={color} />;

const renderDashboardIcon = iconRenderer('dashboard');
const renderOrdersIcon = iconRenderer('orders');
const renderProfileIcon = iconRenderer('user');
const renderHiddenTabBarButton = () => null;

const DashboardNavigator = () => {
  const { theme } = useTheme();
  return (
    <DashboardStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: theme.colors.background },
        freezeOnBlur: true,
      }}
    >
      <DashboardStack.Screen
        name="DashboardHome"
        options={{ headerShown: false }}
      >
        {() => <DashboardScreen mode="customer" />}
      </DashboardStack.Screen>
      <DashboardStack.Screen
        name="AboutUs"
        component={AboutUsScreen}
        options={{ title: 'About Us' }}
      />
      <DashboardStack.Screen
        name="RateUs"
        component={RateUsScreen}
        options={{ title: 'Rate Us' }}
      />
      <DashboardStack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Notifications' }}
      />
    </DashboardStack.Navigator>
  );
};

const BrowseNavigator = () => {
  const { theme } = useTheme();
  return (
    <BrowseStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: theme.colors.background },
        // Suspend rendering + timers for stack screens that aren't on top.
        // Big win on this app because each tab hosts its own native stack
        // with 2-4 screens; without freezeOnBlur, background screens keep
        // reacting to state updates (React Query, i18n, theme) and
        // consume main-thread time during interactions on the foreground.
        freezeOnBlur: true,
      }}
    >
      <BrowseStack.Screen
        name="BrowsePackages"
        component={BrowsePackagesScreen}
        options={{ title: 'Services' }}
      />
      <BrowseStack.Screen
        name="PackageDetail"
        component={PackageDetailScreen}
        options={{ title: 'Package Details' }}
      />
      <BrowseStack.Screen
        name="BookPackage"
        component={BookPackageScreen}
        options={{ title: 'Book Service' }}
      />
    </BrowseStack.Navigator>
  );
};

const OrdersNavigator = () => {
  const { theme } = useTheme();
  return (
    <OrdersStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: theme.colors.background },
        freezeOnBlur: true,
      }}
    >
      <OrdersStack.Screen
        name="MyOrders"
        component={MyOrdersScreen}
        options={{ title: 'My Orders' }}
      />
      <OrdersStack.Screen
        name="OrderDetail"
        component={OrderDetailScreen}
        options={{ title: 'Order Details' }}
      />
      <OrdersStack.Screen
        name="ProviderProfile"
        component={ProviderProfileScreen}
        options={({ route }) => ({
          title: route.params.providerName ?? 'Provider',
        })}
      />
      <OrdersStack.Screen
        name="WriteReview"
        component={WriteReviewScreen}
        options={{ title: 'Write a review' }}
      />
      <OrdersStack.Screen
        name="Payment"
        component={PaymentScreen}
        options={{ title: 'Payment' }}
      />
      <OrdersStack.Screen
        name="ServiceRecord"
        component={ServiceRecordScreen}
        options={{ title: 'Service Record' }}
      />
    </OrdersStack.Navigator>
  );
};

const ProfileNavigator = () => {
  const { theme } = useTheme();
  return (
    <ProfileStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: theme.colors.background },
        freezeOnBlur: true,
      }}
    >
      <ProfileStack.Screen
        name="CustomerProfile"
        component={CustomerProfileScreen}
        options={{ title: 'Profile' }}
      />
      <ProfileStack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ title: 'Edit profile' }}
      />
      <ProfileStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
      <ProfileStack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: 'Change password' }}
      />
    </ProfileStack.Navigator>
  );
};

export const CustomerTabNavigator: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  // Bottom inset avoids the system nav bar / gesture line on phones like
  // the Samsung Galaxy A16 which run edge-to-edge by default.
  //
  // We layer three safety guards so the tab bar can never sit under the
  // system UI, even if `useSafeAreaInsets` reports 0 in a race condition
  // (e.g. very first frame before SafeAreaProvider hydrates):
  //   1. Whatever the OS reports as its bottom inset.
  //   2. A platform-specific minimum floor (Android edge-to-edge devices
  //      need more headroom than iOS which has a well-known home indicator).
  //   3. An absolute safety pad added on top so labels never touch the
  //      system nav strip on any phone.
  const insets = useSafeAreaInsets();
  const platformFloor = Platform.OS === 'android' ? 20 : 12;
  const bottomInset = Math.max(insets.bottom, platformFloor) + 6;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          height: 56 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        // Only mount a tab's stack the first time the user visits it.
        // Cuts initial "login → home" time by not rendering Orders +
        // Profile stacks up-front (they aren't needed until tapped).
        lazy: true,
        // Freeze inactive tabs so their timers, queries and re-renders
        // pause while the user is elsewhere. Combined with lazy this
        // makes tab switches feel snappier.
        freezeOnBlur: true,
      }}
    >
      <Tab.Screen
        name="DashboardTab"
        component={DashboardNavigator}
        options={{
          title: t('tabs.dashboard'),
          tabBarIcon: renderDashboardIcon,
        }}
      />
      <Tab.Screen
        name="BrowseTab"
        component={BrowseNavigator}
        options={{
          title: t('tabs.browse'),
          // Keep the route available for Dashboard service tiles, but remove
          // both its button and layout slot from the customer bottom navigation.
          // Hiding only the button leaves an invisible flex item between
          // Dashboard and Orders, which creates a noticeably larger gap.
          tabBarButton: renderHiddenTabBarButton,
          tabBarItemStyle: { display: 'none' },
        }}
      />
      <Tab.Screen
        name="OrdersTab"
        component={OrdersNavigator}
        options={{ title: t('tabs.orders'), tabBarIcon: renderOrdersIcon }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileNavigator}
        options={{ title: t('tabs.profile'), tabBarIcon: renderProfileIcon }}
      />
    </Tab.Navigator>
  );
};
