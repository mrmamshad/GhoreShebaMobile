import React, { useCallback, useState } from 'react';
import {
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
import { Button, Card, PaymentQrCard, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { CustomerProfileStackParamList } from '@navigation/types';

type Nav = NativeStackNavigationProp<
  CustomerProfileStackParamList,
  'CustomerProfile'
>;

const initialsOf = (name: string): string => {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map(p => p[0]?.toUpperCase() ?? '').join('') || '?';
};

interface DetailRowProps {
  label: string;
  value: string | null | undefined;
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
  danger?: boolean;
}

const ActionRow: React.FC<ActionRowProps> = ({
  label,
  hint,
  onPress,
  danger,
}) => {
  const { theme } = useTheme();
  const color = danger ? theme.colors.danger : theme.colors.text;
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
        <Text style={[styles.actionLabel, { color }]}>{label}</Text>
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

export const CustomerProfileScreen: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();

  const [refreshing, setRefreshing] = React.useState(false);
  const handleRefresh = useCallback(async () => {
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
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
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
            {user?.name ?? 'Customer'}
          </Text>
          {user?.customer_id ? (
            <Text
              style={[styles.customerId, { color: theme.colors.textMuted }]}
            >
              #{user.customer_id}
            </Text>
          ) : null}
        </Card>

        {/* Merchant payment QR — compact tile, tap to enlarge for scanning. */}
        <PaymentQrCard />

        {/* Details */}
        <View>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            DETAILS
          </Text>
          <Card>
            <DetailRow label="Email" value={user?.email} />
            <DetailRow label="Phone" value={user?.phone} />
            <DetailRow
              label="Alternative phone"
              value={user?.alternative_number}
            />
            <DetailRow label="Address" value={user?.address} />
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
              hint="Update your name, contact and address."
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
    gap: 8,
  },
  avatar: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: 4,
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { fontSize: 30, fontWeight: '700' },
  name: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  customerId: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.6,
    marginTop: 2,
  },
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
