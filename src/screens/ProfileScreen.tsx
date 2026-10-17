import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@features/auth';
import { Button, Card, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';

export const ProfileScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme } = useTheme();

  const initial = user?.name?.charAt(0)?.toUpperCase() ?? '?';

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { padding: theme.spacing.lg, gap: theme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.identityCard} elevation="md">
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: theme.colors.primarySoft,
                borderRadius: theme.radius.pill,
              },
            ]}
          >
            <Text style={[styles.avatarText, { color: theme.colors.primary }]}>
              {initial}
            </Text>
          </View>
          <Text style={[styles.name, { color: theme.colors.text }]}>
            {user?.name ?? 'Unknown user'}
          </Text>
          <Text style={[styles.email, { color: theme.colors.textMuted }]}>
            {user?.email ?? ''}
          </Text>
        </Card>

        <View>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            ACCOUNT
          </Text>
          <Card padded={false} style={styles.groupCard}>
            <ProfileRow label="App version" value="0.0.1" />
          </Card>
        </View>

        <Button
          title="Log out"
          variant="danger"
          onPress={logout}
          accessibilityLabel="Log out of your account"
        />
      </ScrollView>
    </Screen>
  );
};

interface ProfileRowProps {
  label: string;
  value: string;
}

const ProfileRow: React.FC<ProfileRowProps> = ({ label, value }) => {
  const { theme } = useTheme();

  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: theme.colors.text }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: theme.colors.textMuted }]}>
        {value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  identityCard: {
    alignItems: 'center',
  },
  avatar: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: { fontSize: 32, fontWeight: '700' },
  name: { fontSize: 20, fontWeight: '700' },
  email: { fontSize: 13, marginTop: 4 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    overflow: 'hidden',
  },
  row: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLabel: { fontSize: 15 },
  rowValue: { fontSize: 14 },
  check: { fontSize: 16, fontWeight: '700' },
});
