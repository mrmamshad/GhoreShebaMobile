import React from 'react';
import { Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBarIcon, type TabIconName } from '@components/common';
import { ChangeProviderPasswordScreen } from '@features/provider/screens/ChangeProviderPasswordScreen';
import { CompleteTaskScreen } from '@features/provider/screens/CompleteTaskScreen';
import { EditProviderProfileScreen } from '@features/provider/screens/EditProviderProfileScreen';
import { MyIdCardScreen } from '@features/provider/screens/MyIdCardScreen';
import { JobsScreen } from '@features/provider/screens/JobsScreen';
import { PayoutAccountsScreen } from '@features/provider/screens/PayoutAccountsScreen';
import { ProviderProfileScreen } from '@features/provider/screens/ProviderProfileScreen';
import { ProviderWalletScreen } from '@features/provider/screens/ProviderWalletScreen';
import { ProviderSettingsScreen } from '@features/provider/screens/ProviderSettingsScreen';
import { ScheduleScreen } from '@features/provider/screens/ScheduleScreen';
import { ProviderRecordScreen } from '@features/provider/screens/ProviderRecordScreen';
import { ProviderRecordDetailScreen } from '@features/provider/screens/ProviderRecordDetailScreen';
import { TaskDetailScreen } from '@features/provider/screens/TaskDetailScreen';
import { TodayScreen } from '@features/provider/screens/TodayScreen';
import { NotificationsScreen } from '@features/notifications';
import { useTheme } from '@shared/theme';

import type {
  ProviderJobsStackParamList,
  ProviderProfileStackParamList,
  ProviderScheduleStackParamList,
  ProviderTabParamList,
  ProviderTodayStackParamList,
} from './types';

const Tab = createBottomTabNavigator<ProviderTabParamList>();
const TodayStack = createNativeStackNavigator<ProviderTodayStackParamList>();
const JobsStack = createNativeStackNavigator<ProviderJobsStackParamList>();
const ScheduleStack =
  createNativeStackNavigator<ProviderScheduleStackParamList>();
const ProfileStack =
  createNativeStackNavigator<ProviderProfileStackParamList>();

// Kept for reference; direct memoized renderers below are what the
// Tab.Screen `tabBarIcon` props now use so React reconciles the same
// function reference across renders (avoids re-mounting icon nodes).
const iconRenderer =
  (name: TabIconName) =>
  ({ focused, color }: { focused: boolean; color: string }) =>
    <TabBarIcon name={name} focused={focused} color={color} />;

// Precomputed so React sees the same function identity across renders
// (Tab.Screen re-mounts otherwise on any re-render of the parent).
const renderHomeIcon = iconRenderer('home');
const renderClipboardIcon = iconRenderer('clipboard');
const renderCalendarIcon = iconRenderer('calendar');
const renderUserIcon = iconRenderer('user');

const commonScreenOptions = (bg: string, fg: string) => ({
  headerStyle: { backgroundColor: bg },
  headerTintColor: fg,
  headerShadowVisible: false,
  headerTitleStyle: { fontWeight: '600' as const },
  // Freeze off-screen native-stack screens (per-tab) so their timers,
  // React Query subscriptions, and re-renders pause while the user is
  // on a foreground screen. See CustomerTabNavigator for the same
  // pattern and reasoning.
  freezeOnBlur: true,
});

const TodayNavigator = () => {
  const { theme } = useTheme();
  return (
    <TodayStack.Navigator
      screenOptions={{
        ...commonScreenOptions(theme.colors.surface, theme.colors.text),
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <TodayStack.Screen
        name="Today"
        component={TodayScreen}
        options={{ headerShown: false }}
      />
      <TodayStack.Screen
        name="TaskDetail"
        component={TaskDetailScreen}
        options={{ title: 'Job details' }}
      />
      <TodayStack.Screen
        name="CompleteTask"
        component={CompleteTaskScreen}
        options={{ title: 'Complete job' }}
      />
      <TodayStack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Notifications' }}
      />
    </TodayStack.Navigator>
  );
};

const JobsNavigator = () => {
  const { theme } = useTheme();
  return (
    <JobsStack.Navigator
      screenOptions={{
        ...commonScreenOptions(theme.colors.surface, theme.colors.text),
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <JobsStack.Screen
        name="Jobs"
        component={JobsScreen}
        options={{ title: 'Jobs' }}
      />
      <JobsStack.Screen
        name="TaskDetail"
        component={TaskDetailScreen}
        options={{ title: 'Job details' }}
      />
      <JobsStack.Screen
        name="CompleteTask"
        component={CompleteTaskScreen}
        options={{ title: 'Complete job' }}
      />
    </JobsStack.Navigator>
  );
};

const ScheduleNavigator = () => {
  const { theme } = useTheme();
  return (
    <ScheduleStack.Navigator
      screenOptions={{
        ...commonScreenOptions(theme.colors.surface, theme.colors.text),
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <ScheduleStack.Screen
        name="Schedule"
        component={ScheduleScreen}
        options={{ title: 'Schedule' }}
      />
      <ScheduleStack.Screen
        name="TaskDetail"
        component={TaskDetailScreen}
        options={{ title: 'Job details' }}
      />
      <ScheduleStack.Screen
        name="CompleteTask"
        component={CompleteTaskScreen}
        options={{ title: 'Complete job' }}
      />
      <ScheduleStack.Screen
        name="ProviderRecord"
        component={ProviderRecordScreen}
        options={{ title: 'Service Record' }}
      />
      <ScheduleStack.Screen
        name="ProviderRecordDetail"
        component={ProviderRecordDetailScreen}
        options={{ title: 'Service Record' }}
      />
    </ScheduleStack.Navigator>
  );
};

const ProfileNavigator = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  return (
    <ProfileStack.Navigator
      screenOptions={{
        ...commonScreenOptions(theme.colors.surface, theme.colors.text),
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <ProfileStack.Screen
        name="ProviderProfile"
        component={ProviderProfileScreen}
        options={{ title: 'Profile' }}
      />
      <ProfileStack.Screen
        name="MyIdCard"
        component={MyIdCardScreen}
        options={{ title: 'My ID' }}
      />
      <ProfileStack.Screen
        name="Wallet"
        component={ProviderWalletScreen}
        options={{ title: 'My Wallet' }}
      />
      <ProfileStack.Screen
        name="EditProfile"
        component={EditProviderProfileScreen}
        options={{ title: 'Edit profile' }}
      />
      <ProfileStack.Screen
        name="PayoutAccounts"
        component={PayoutAccountsScreen}
        options={{ title: t('payout.title') }}
      />
      <ProfileStack.Screen
        name="Settings"
        component={ProviderSettingsScreen}
        options={{ title: 'Settings' }}
      />
      <ProfileStack.Screen
        name="ChangePassword"
        component={ChangeProviderPasswordScreen}
        options={{ title: 'Change password' }}
      />
    </ProfileStack.Navigator>
  );
};

export const ProviderTabNavigator: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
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
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
        // Only mount a tab's stack when first visited (cuts startup
        // work), and freeze inactive tabs so their subscriptions pause.
        lazy: true,
        freezeOnBlur: true,
      }}
    >
      <Tab.Screen
        name="TodayTab"
        component={TodayNavigator}
        options={{ title: t('tabs.today'), tabBarIcon: renderHomeIcon }}
      />
      <Tab.Screen
        name="JobsTab"
        component={JobsNavigator}
        options={{ title: t('tabs.jobs'), tabBarIcon: renderClipboardIcon }}
      />
      <Tab.Screen
        name="ScheduleTab"
        component={ScheduleNavigator}
        options={{ title: t('tabs.schedule'), tabBarIcon: renderCalendarIcon }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileNavigator}
        options={{ title: t('tabs.profile'), tabBarIcon: renderUserIcon }}
      />
    </Tab.Navigator>
  );
};
