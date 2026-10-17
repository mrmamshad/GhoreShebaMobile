import React from 'react';
import { Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBarIcon, type TabIconName } from '@components/common';
import { HospitalClinicListScreen } from '@features/partners/screens';
import { DashboardScreen } from '@screens/DashboardScreen';
import { ProfileScreen } from '@screens/ProfileScreen';
import { useTheme } from '@shared/theme';

import type { MainTabParamList, PartnersStackParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const PartnersStack = createNativeStackNavigator<PartnersStackParamList>();

const iconRenderer =
  (name: TabIconName) =>
  ({ focused, color }: { focused: boolean; color: string }) =>
    <TabBarIcon name={name} focused={focused} color={color} />;

const renderDashboardTabIcon = iconRenderer('dashboard');
const renderPartnersTabIcon = iconRenderer('hospital');
const renderProfileTabIcon = iconRenderer('user');

const PartnersNavigator = () => {
  const { theme } = useTheme();

  return (
    <PartnersStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <PartnersStack.Screen
        name="HospitalClinicList"
        component={HospitalClinicListScreen}
        options={{ title: 'Service Partners' }}
      />
    </PartnersStack.Navigator>
  );
};

export const MainTabNavigator: React.FC = () => {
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
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tab.Screen
        name="DashboardTab"
        component={DashboardScreen}
        options={{ title: t('tabs.home'), tabBarIcon: renderDashboardTabIcon }}
      />
      <Tab.Screen
        name="PartnersTab"
        component={PartnersNavigator}
        options={{ title: t('tabs.partners'), tabBarIcon: renderPartnersTabIcon }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{ title: t('tabs.profile'), tabBarIcon: renderProfileTabIcon }}
      />
    </Tab.Navigator>
  );
};
