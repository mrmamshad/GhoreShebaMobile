import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useAuth } from '@features/auth';
import { Button, Card, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { ProviderProfileStackParamList } from '@navigation/types';

type Nav = NativeStackNavigationProp<
  ProviderProfileStackParamList,
  'ProviderProfile'
>;

const initialsOf = (name: string): string => {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map(p => p[0]?.toUpperCase() ?? '').join('') || '?';
};

const humanRole = (role?: string): string => {
  if (!role) return 'Provider';
  const map: Record<string, string> = {
    caregiver: 'Caregiver',
    health_messenger: 'Health Messenger',
    'health messenger': 'Health Messenger',
  };
  if (map[role]) return map[role];
  // Registration-type keys (nursing, cleaning, rent_a_car…) — title-case
  // so the primary service reads as a label, not a raw key.
  return role.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
};

interface DetailRowProps {
  label: string;
  value?: string | null;
}

const DetailRow: React.FC<DetailRowProps> = ({ label, value }) => {
  const { theme } = useTheme();
  return (
    <View
      style={[styles.detailRow, { borderBottomColor: theme.colors.border }]}
    >
      <Text style={[styles.detailLabel, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <Text
        style={[
          styles.detailValue,
          { color: value ? theme.colors.text : theme.colors.textMuted },
        ]}
      >
        {value || 'Not set'}
      </Text>
    </View>
  );
};

interface ActionRowProps {
  label: string;
  hint?: string;
  onPress: () => void;
}

const ActionRow: React.FC<ActionRowProps> = ({ label, hint, onPress }) => {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionRow,
        { borderBottomColor: theme.colors.border, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <View style={styles.actionText}>
        <Text style={[styles.actionLabel, { color: theme.colors.text }]}>
          {label}
        </Text>
        {hint ? (
          <Text style={[styles.actionHint, { color: theme.colors.textMuted }]}>
            {hint}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.chev, { color: theme.colors.textMuted }]}>›</Text>
    </Pressable>
  );
};

export const ProviderProfileScreen: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshUser();
    } catch {
      // Non-fatal.
    } finally {
      setRefreshing(false);
    }
  }, [refreshUser]);

  // Native Alert can't take brand colours — themed modal, same as the
  // cancel-booking confirmation on OrderDetailScreen.
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const confirmLogout = () => setLogoutConfirmOpen(true);

  const initials = initialsOf(user?.name ?? '');

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { padding: theme.spacing.lg, gap: theme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Hero */}
        <Card style={styles.hero}>
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: theme.colors.primary + '15',
                borderColor: theme.colors.primary + '30',
                borderRadius: theme.radius.pill,
                overflow: 'hidden',
              },
            ]}
          >
            {user?.avatar ? (
              <Image
                source={{ uri: user.avatar }}
                style={styles.avatarImage}
                resizeMode="cover"
                accessibilityLabel={`${user.name}'s profile photo`}
              />
            ) : user?.selfie ? (
              <Image
                source={{ uri: user.selfie }}
                style={styles.avatarImage}
                resizeMode="cover"
                accessibilityLabel={`${user.name}'s selfie`}
              />
            ) : (
              <Text
                style={[styles.avatarText, { color: theme.colors.primary }]}
              >
                {initials}
              </Text>
            )}
          </View>
          <Text style={[styles.name, { color: theme.colors.text }]}>
            {user?.name ?? 'Provider'}
          </Text>
          <View
            style={[
              styles.rolePill,
              { backgroundColor: theme.colors.primary + '15' },
            ]}
          >
            <Text style={[styles.roleText, { color: theme.colors.primary }]}>
              {humanRole(
                user?.employee?.primary_registration_type ?? user?.type,
              )}
            </Text>
          </View>
        </Card>

        {/* Details */}
        <View>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            DETAILS
          </Text>
          <Card>
            <DetailRow label="Email" value={user?.email} />
            <DetailRow label="Phone" value={user?.phone ?? undefined} />
            <DetailRow label="Role" value={humanRole(user?.type)} />
            <DetailRow label="Status" value={user?.status ?? 'active'} />
          </Card>
        </View>

        {/* Actions */}
        <View>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            MANAGE
          </Text>
          <Card>
            <ActionRow
              label="Edit profile"
              hint="Update your name, email and phone."
              onPress={() => navigation.navigate('EditProfile')}
            />
            <ActionRow
              label="Settings"
              hint="Theme, notifications, password and more."
              onPress={() => navigation.navigate('Settings')}
            />
          </Card>
        </View>

        <Button title="Log out" variant="danger" onPress={confirmLogout} />
      </ScrollView>

      {/* Log-out confirmation — dark-brown title/subtitle, green actions. */}
      <Modal
        visible={logoutConfirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutConfirmOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.colors.surface,
                borderRadius: theme.radius.lg,
              },
            ]}
          >
            <Text
              style={[
                styles.modalTitle,
                { color: theme.colors.text, fontWeight: '700' },
              ]}
            >
              Log out?
            </Text>
            <Text style={[styles.modalSubtitle, { color: theme.colors.text }]}>
              You will need to sign in again.
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setLogoutConfirmOpen(false)}
                style={({ pressed }) => [
                  styles.modalActionBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text
                  style={[
                    styles.modalActionText,
                    { color: theme.colors.success, fontWeight: '700' },
                  ]}
                >
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setLogoutConfirmOpen(false);
                  logout();
                }}
                style={({ pressed }) => [
                  styles.modalActionBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text
                  style={[
                    styles.modalActionText,
                    { color: theme.colors.success, fontWeight: '700' },
                  ]}
                >
                  Log out
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  hero: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 10,
  },
  avatar: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { fontSize: 30, fontWeight: '700' },
  name: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  rolePill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleText: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  detailRow: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  detailValue: { fontSize: 14, lineHeight: 20 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionText: { flex: 1, paddingRight: 12 },
  actionLabel: { fontSize: 14, fontWeight: '600' },
  actionHint: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  chev: { fontSize: 22, fontWeight: '400' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 28,
  },
  modalCard: {
    padding: 24,
  },
  modalTitle: {
    fontSize: 18,
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 22,
  },
  modalActionBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  modalActionText: {
    fontSize: 15,
  },
});
