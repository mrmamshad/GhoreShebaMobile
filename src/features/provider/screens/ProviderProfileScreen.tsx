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
import { useTranslation } from 'react-i18next';

import { formatProviderLocation } from '@api';
import { useAuth } from '@features/auth';
import { useWallet } from '@features/provider/hooks';
import { PROVIDER_REGISTRATION_TYPES } from '@features/auth/lib/registrationTypes';
import { Button, Card, PaymentQrCard, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { ProviderProfileStackParamList } from '@navigation/types';

const mapPinIcon = require('../../../../assets/brand/map-pin.png');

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
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const wallet = useWallet();
  const walletBalance = Number(wallet.data?.balance ?? 0);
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
  const locationLabel = formatProviderLocation(user?.employee);
  const employeeId =
    user?.employee?.employee_id ||
    user?.employee_id ||
    (user?.id ? `SP-${user.id}` : null);
  const bloodGroup = user?.employee?.blood_group || user?.blood_group || null;

  const serviceTypes: string[] = (() => {
    const raw = user?.employee?.registration_types;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
    }
    const single = user?.employee?.primary_registration_type ?? user?.type;
    return single ? [single] : [];
  })();

  const formatServiceType = (key: string): string => {
    const match = PROVIDER_REGISTRATION_TYPES.find(opt => opt.value === key);
    return match ? t(match.labelKey) : humanRole(key);
  };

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
          {locationLabel ? (
            <View style={styles.locationRow}>
              <Image
                source={mapPinIcon}
                style={styles.locationIcon}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
              <Text
                style={[
                  styles.locationText,
                  { color: theme.colors.textMuted },
                ]}
                numberOfLines={2}
              >
                {locationLabel}
              </Text>
            </View>
          ) : null}
          <View
            style={[
              styles.rolePill,
              { backgroundColor: theme.colors.primary + '15' },
            ]}
          >
            <Text style={[styles.roleText, { color: theme.colors.primary }]}>
              {user?.provider_type === 'partner'
                ? 'Service Partner'
                : 'Service Provider'}
            </Text>
          </View>
        </Card>

        {/* Wallet summary */}
        <Card>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open my wallet"
            onPress={() => navigation.navigate('Wallet')}
            style={({ pressed }) => [
              styles.walletRow,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.walletText}>
              <Text
                style={[
                  styles.walletLabel,
                  { color: theme.colors.textMuted },
                ]}
              >
                WALLET
              </Text>
              <Text style={[styles.walletBalance, { color: theme.colors.text }]}>
                ৳ {walletBalance.toFixed(2)}
              </Text>
              <Text style={[styles.walletHint, { color: theme.colors.textMuted }]}>
                Available balance · History &amp; withdraw
              </Text>
            </View>
            <Text style={[styles.chev, { color: theme.colors.textMuted }]}>
              ›
            </Text>
          </Pressable>
        </Card>

        {/* Merchant payment QR — compact tile, tap to enlarge for scanning. */}
        <PaymentQrCard />

        {/* Services list */}
        {serviceTypes.length > 0 ? (
          <View>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              SERVICES ({serviceTypes.length})
            </Text>
            <Card>
              {serviceTypes.map((typeKey, idx) => (
                <View
                  key={typeKey}
                  style={[
                    styles.serviceRow,
                    idx < serviceTypes.length - 1
                      ? {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: theme.colors.border,
                        }
                      : null,
                  ]}
                >
                  <View
                    style={[
                      styles.serviceCheck,
                      { backgroundColor: theme.colors.primary + '16' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.serviceCheckText,
                        { color: theme.colors.primary },
                      ]}
                    >
                      ✓
                    </Text>
                  </View>
                  <Text
                    style={[styles.serviceLabel, { color: theme.colors.text }]}
                  >
                    {formatServiceType(typeKey)}
                  </Text>
                </View>
              ))}
            </Card>
          </View>
        ) : null}

        {/* Details */}
        <View>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            DETAILS
          </Text>
          <Card>
            <Pressable
              onPress={() => navigation.navigate('MyIdCard')}
              accessibilityRole="button"
              accessibilityLabel="View My ID card"
              style={({ pressed }) => [
                styles.detailRow,
                {
                  borderBottomColor: theme.colors.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <View>
                <Text
                  style={[styles.detailLabel, { color: theme.colors.textMuted }]}
                >
                  Employee ID
                </Text>
                <Text
                  style={[
                    styles.detailValue,
                    { color: theme.colors.primary, fontWeight: '700' },
                  ]}
                >
                  {employeeId || 'Not set'}
                </Text>
              </View>
              <Text style={[styles.myIdLink, { color: theme.colors.primary }]}>
                My ID ›
              </Text>
            </Pressable>
            <DetailRow label="Email" value={user?.email} />
            <DetailRow label="Phone" value={user?.phone ?? undefined} />
            {user?.provider_type !== 'partner' ? (
              <DetailRow label="Blood Group" value={bloodGroup} />
            ) : null}
            <DetailRow label="Location" value={locationLabel} />
            <DetailRow
              label="Account Type"
              value={
                user?.provider_type === 'partner'
                  ? 'Service Partner'
                  : 'Service Provider'
              }
            />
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
              label="My Wallet"
              hint="Earnings, history and withdrawal requests."
              onPress={() => navigation.navigate('Wallet')}
            />
            <ActionRow
              label="My ID"
              hint="View your official Ghore Seba digital ID card."
              onPress={() => navigation.navigate('MyIdCard')}
            />
            <ActionRow
              label="Edit profile"
              hint="Update your profile photo."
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
  walletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  walletText: { flex: 1 },
  walletLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    marginBottom: 4,
  },
  walletBalance: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  walletHint: { fontSize: 12, marginTop: 4 },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
  },
  locationIcon: {
    width: 14,
    height: 14,
  },
  locationText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    flexShrink: 1,
  },
  myIdLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  rolePill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 12,
  },
  serviceCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceCheckText: {
    fontSize: 12,
    fontWeight: '700',
  },
  serviceLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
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
