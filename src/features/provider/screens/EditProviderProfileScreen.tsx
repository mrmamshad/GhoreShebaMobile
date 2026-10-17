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
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { authApi } from '@api';
import { SelfieField } from '@features/auth/components/SelfieField';
import type { PickedFile } from '@features/auth/screens/register/types';
import { useAuth } from '@features/auth';
import { getApiErrorMessage } from '@shared/api';
import { Button, Card, Input, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { ProviderProfileStackParamList } from '@navigation/types';

type Nav = NativeStackNavigationProp<
  ProviderProfileStackParamList,
  'EditProfile'
>;

export const EditProviderProfileScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const { user, setUser } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  // New selfie picked from camera/gallery — only sent when changed.
  const [selfieFile, setSelfieFile] = useState<PickedFile | undefined>(
    undefined,
  );
  const [savedVisible, setSavedVisible] = useState(false);

  const mutation = useMutation({
    mutationFn: async () =>
      authApi.updateStaffProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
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
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter your name.');
      return;
    }
    if (!email.trim()) {
      Alert.alert('Email required', 'Please enter your email.');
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
            <Input
              label="Full name"
              value={name}
              onChangeText={setName}
              placeholder="Your full name"
              autoCapitalize="words"
            />
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
            />
            <Input
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 01700000000"
              keyboardType="phone-pad"
            />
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
            <SelfieField
              value={selfieFile}
              onChange={setSelfieFile}
              required={false}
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
