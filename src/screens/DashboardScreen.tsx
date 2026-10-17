import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import Toast from 'react-native-toast-message';

import { useAuth } from '@features/auth';
import { Screen } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { MainTabParamList } from '@navigation/types';

interface Tile {
  id: string;
  title: string;
  icon: string;
  accent: string;
  route?: keyof MainTabParamList;
  description: string;
}

const TILES: Tile[] = [
  {
    id: 'partners',
    title: 'Service Partners',
    icon: '🏥',
    accent: '#4f46e5',
    route: 'PartnersTab',
    description: 'Hospitals, clinics & diagnostics',
  },
  {
    id: 'requests',
    title: 'Service Requests',
    icon: '📋',
    accent: '#059669',
    description: 'Track new & ongoing requests',
  },
  {
    id: 'caregivers',
    title: 'Caregivers',
    icon: '🤝',
    accent: '#ea580c',
    description: 'Onboard and manage caregivers',
  },
  {
    id: 'messenger',
    title: 'Health Messengers',
    icon: '💬',
    accent: '#7c3aed',
    description: 'Field messenger operations',
  },
  {
    id: 'packages',
    title: 'Service Packages',
    icon: '📦',
    accent: '#2563eb',
    description: 'Design pricing & offers',
  },
  {
    id: 'members',
    title: 'Members',
    icon: '👥',
    accent: '#0891b2',
    description: 'Samity members & subscribers',
  },
  {
    id: 'employees',
    title: 'Employees',
    icon: '🧑‍💼',
    accent: '#0d9488',
    description: 'HR & attendance',
  },
  {
    id: 'settings',
    title: 'Settings',
    icon: '⚙️',
    accent: '#6b7280',
    route: 'ProfileTab',
    description: 'Preferences & account',
  },
];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) {
    return 'Good night';
  }
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 17) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

export const DashboardScreen: React.FC = () => {
  const nav =
    useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const { user } = useAuth();
  const { theme } = useTheme();

  const rows = useMemo(() => {
    const chunks: Tile[][] = [];
    for (let i = 0; i < TILES.length; i += 2) {
      chunks.push(TILES.slice(i, i + 2));
    }
    return chunks;
  }, []);

  const handleTile = (tile: Tile) => {
    if (tile.route) {
      nav.navigate(tile.route as never);
      return;
    }
    Toast.show({
      type: 'info',
      text1: tile.title,
      text2: 'Coming soon',
    });
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { padding: theme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.greeting, { color: theme.colors.textMuted }]}>
            {greeting()},
          </Text>
          <Text style={[styles.name, { color: theme.colors.text }]}>
            {user?.name ?? 'there'} 👋
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
            Here’s what you can do today
          </Text>
        </View>

        <View style={styles.grid}>
          {rows.map((row, rowIndex) => (
            <View key={rowIndex} style={styles.row}>
              {row.map(tile => (
                <Pressable
                  key={tile.id}
                  accessibilityRole="button"
                  accessibilityLabel={tile.title}
                  onPress={() => handleTile(tile)}
                  style={({ pressed }) => [styles.col, pressed && styles.pressed]}
                >
                  <View
                    style={[
                      styles.tile,
                      theme.elevation.sm,
                      {
                        backgroundColor: theme.colors.surfaceElevated,
                        borderRadius: theme.radius.lg,
                        borderColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.iconBadge,
                        {
                          backgroundColor: `${tile.accent}1A`,
                          borderRadius: theme.radius.md,
                        },
                      ]}
                    >
                      <Text style={styles.iconGlyph}>{tile.icon}</Text>
                    </View>
                    <Text
                      style={[styles.tileTitle, { color: theme.colors.text }]}
                      numberOfLines={1}
                    >
                      {tile.title}
                    </Text>
                    <Text
                      style={[
                        styles.tileDescription,
                        { color: theme.colors.textMuted },
                      ]}
                      numberOfLines={2}
                    >
                      {tile.description}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  header: { marginBottom: 20 },
  greeting: { fontSize: 14, marginBottom: 2 },
  name: { fontSize: 26, fontWeight: '700' },
  subtitle: { fontSize: 13, marginTop: 4 },
  grid: { gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  tile: {
    padding: 16,
    borderWidth: 1,
    minHeight: 128,
    justifyContent: 'space-between',
  },
  iconBadge: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  iconGlyph: { fontSize: 20 },
  tileTitle: { fontSize: 14, fontWeight: '600' },
  tileDescription: { fontSize: 12, marginTop: 4, lineHeight: 16 },
});
