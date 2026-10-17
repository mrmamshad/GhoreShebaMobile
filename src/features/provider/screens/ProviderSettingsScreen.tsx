import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { env } from '@app-config';
import { TermsViewModal } from '@features/auth/components';
import { useAuth } from '@features/auth';
import { Card, Screen } from '@shared/components';
import { useNotificationsEnabled } from '@shared/hooks';
import { useTheme } from '@shared/theme';
import type { ProviderProfileStackParamList } from '@navigation/types';

// Single source of truth for the version string lives in `env.appVersion`
// (see `src/config/env.ts`).
const APP_VERSION = env.appVersion;

type Nav = NativeStackNavigationProp<
  ProviderProfileStackParamList,
  'Settings'
>;

interface RowProps {
  label: string;
  hint?: string;
  right?: React.ReactNode;
  onPress?: () => void;
}

const Row: React.FC<RowProps> = ({ label, hint, right, onPress }) => {
  const { theme } = useTheme();
  const inner = (
    <View style={[styles.row, { borderBottomColor: theme.colors.border }]}>
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: theme.colors.text }]}>
          {label}
        </Text>
        {hint ? (
          <Text
            style={[styles.rowHint, { color: theme.colors.textMuted }]}
            numberOfLines={2}
          >
            {hint}
          </Text>
        ) : null}
      </View>
      {right ? <View>{right}</View> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
      >
        {inner}
      </Pressable>
    );
  }
  return inner;
};

export const ProviderSettingsScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const { termsText } = useAuth();
  const [showTerms, setShowTerms] = useState(false);
  const { enabled: notificationsEnabled, setEnabled: setNotificationsEnabled } =
    useNotificationsEnabled();

  return (
    <Screen>
      <TermsViewModal
        visible={showTerms}
        text={termsText ?? ''}
        onClose={() => setShowTerms(false)}
      />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { padding: theme.spacing.lg, gap: theme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            NOTIFICATIONS
          </Text>
          <Card>
            <Row
              label="Push notifications"
              hint="Get notified when a new job is assigned."
              right={
                <Switch
                  value={notificationsEnabled}
                  onValueChange={setNotificationsEnabled}
                  trackColor={{
                    false: theme.colors.border,
                    true: theme.colors.primary,
                  }}
                  thumbColor={theme.colors.surface}
                />
              }
            />
          </Card>
        </View>

        <View>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            ACCOUNT
          </Text>
          <Card>
            <Row
              label="Change password"
              hint="Update your account password."
              right={
                <Text style={[styles.chev, { color: theme.colors.textMuted }]}>
                  ›
                </Text>
              }
              onPress={() => navigation.navigate('ChangePassword')}
            />
          </Card>
        </View>

        <View>
          <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
            ABOUT
          </Text>
          <Card>
            <Row label="App version" hint={APP_VERSION} />
            <Row
              label="Terms and condition of service"
              hint="Review the terms you agreed to."
              right={
                <Text style={[styles.chev, { color: theme.colors.textMuted }]}>
                  ›
                </Text>
              }
              onPress={() => setShowTerms(true)}
            />
          </Card>
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, paddingRight: 12 },
  rowLabel: { fontSize: 14, fontWeight: '600' },
  rowHint: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  chev: { fontSize: 22, fontWeight: '400' },
});
