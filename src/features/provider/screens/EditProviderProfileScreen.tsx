import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { authApi, formatProviderLocation } from '@api';
import { SelfieField } from '@features/auth/components/SelfieField';
import type { PickedFile } from '@features/auth/screens/register/types';
import { useAuth } from '@features/auth';
import { getApiErrorMessage } from '@shared/api';
import { resolveStorageUrl } from '@shared/lib';
import { Button, Card, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { ProviderProfileStackParamList } from '@navigation/types';

type Nav = NativeStackNavigationProp<
  ProviderProfileStackParamList,
  'EditProfile'
>;

const InfoRow: React.FC<{ label: string; value: string }> = ({
  label,
  value,
}) => {
  const { theme } = useTheme();
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <Text style={[styles.infoValue, { color: theme.colors.text }]}>
        {value}
      </Text>
    </View>
  );
};

export const EditProviderProfileScreen: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const { user, setUser } = useAuth();

  // The provider can only change the profile photo from the app. Name,
  // email, phone, blood group and location are read-only here — edits go
  // through the admin panel (employee update request flow).
  const locationLabel = formatProviderLocation(user?.employee);
  const bloodGroup =
    user?.employee?.blood_group ?? user?.blood_group ?? null;
  // New selfie picked from camera/gallery — only sent when changed.
  const [selfieFile, setSelfieFile] = useState<PickedFile | undefined>(
    undefined,
  );
  const [savedVisible, setSavedVisible] = useState(false);

  const mutation = useMutation({
    mutationFn: async () =>
      authApi.updateStaffProfile({
        selfie: selfieFile
          ? {
              uri: selfieFile.uri,
              name: selfieFile.name,
              type: selfieFile.type,
            }
          : null,
      }),
    onSuccess: updated => {
      setUser(updated);
      setSavedVisible(true);
    },
    onError: err => {
      Alert.alert(
        'Update failed',
        getApiErrorMessage(err, 'Could not update your profile.'),
      );
    },
  });

  const submit = () => {
    if (!selfieFile) {
      Alert.alert(
        'Photo required',
        'Choose a new profile photo to update.',
      );
      return;
    }
    mutation.mutate();
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { padding: theme.spacing.lg, gap: theme.spacing.lg },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Card>
            <InfoRow label="Full name" value={user?.name || '—'} />
            {user?.email ? (
              <InfoRow label="Email" value={user.email} />
            ) : null}
            {user?.phone ? (
              <InfoRow label="Phone" value={user.phone} />
            ) : null}
            {user?.provider_type !== 'partner' && bloodGroup ? (
              <InfoRow label="Blood Group" value={bloodGroup} />
            ) : null}
            {locationLabel ? (
              <InfoRow label="Location" value={locationLabel} />
            ) : null}
            <Text
              style={[styles.lockHint, { color: theme.colors.textMuted }]}
            >
              These details can only be changed by the Ghore Seba admin. You
              can update your profile photo and payment details below.
            </Text>
          </Card>

          {user?.avatar_pending ? (
            <View
              style={[
                styles.pendingNotice,
                {
                  backgroundColor: theme.colors.primarySoft,
                  borderColor: theme.colors.primary + '40',
                },
              ]}
            >
              <Text
                style={[
                  styles.pendingNoticeText,
                  { color: theme.colors.primaryStrong },
                ]}
              >
                New selfie pending admin approval. Your profile photo will
                update once it is approved.
              </Text>
            </View>
          ) : null}

          <Card>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('PayoutAccounts')}
              style={({ pressed }) => [
                styles.payoutRow,
                { opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <View style={styles.flex}>
                <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                  {t('payout.title')}
                </Text>
                <Text
                  style={[styles.payoutHint, { color: theme.colors.textMuted }]}
                >
                  {t('payout.menuHint')}
                </Text>
              </View>
              <Text style={[styles.chev, { color: theme.colors.textMuted }]}>
                ›
              </Text>
            </Pressable>
          </Card>

          <Card>
            <SelfieField
              value={selfieFile}
              onChange={setSelfieFile}
              required={false}
              currentImageUri={resolveStorageUrl(
                user?.avatar || user?.selfie || user?.avatar_pending,
              )}
            />
          </Card>

          <Button
            title="Save changes"
            onPress={submit}
            loading={mutation.isPending}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* "Saved" dialog — brown bold title, brown subtitle, green OK text. */}
      <Modal
        visible={savedVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSavedVisible(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
            onPress={() => setSavedVisible(false)}
          />
          <View
            style={[
              styles.dialog,
              { backgroundColor: theme.colors.surfaceElevated },
            ]}
          >
            <Text style={[styles.savedTitle, { color: theme.colors.text }]}>
              Saved
            </Text>
            <Text style={[styles.savedMessage, { color: theme.colors.text }]}>
              Your profile has been updated.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSavedVisible(false);
                navigation.goBack();
              }}
              style={({ pressed }) => [
                styles.okBtn,
                { opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text
                style={[
                  styles.okText,
                  { color: theme.colors.success, fontWeight: '700' },
                ]}
              >
                OK
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  infoRow: {
    paddingVertical: 8,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: '500',
  },
  payoutRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  payoutHint: { fontSize: 12, marginTop: 2 },
  chev: { fontSize: 22 },
  lockHint: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 17,
  },
  pendingNotice: {
    padding: 12,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pendingNoticeText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },

  /* saved dialog (centered, alert-like) */
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  dialog: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 16,
    zIndex: 1,
    alignItems: 'center',
  },
  savedTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  savedMessage: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 16,
  },
  okBtn: { paddingHorizontal: 24, paddingVertical: 10 },
  okText: { fontSize: 16 },
});
