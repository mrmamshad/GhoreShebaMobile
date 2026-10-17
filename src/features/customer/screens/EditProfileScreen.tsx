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
import type { UpdateProfilePayload } from '@api';
import { SelfieField } from '@features/auth/components/SelfieField';
import type { PickedFile } from '@features/auth/screens/register/types';
import { useAuth } from '@features/auth';
import { getApiErrorMessage } from '@shared/api';
import { Button, Card, Input, Screen } from '@shared/components';
import { useKeyboardAwareScroll } from '@shared/hooks';
import { useTheme } from '@shared/theme';
import type { CustomerProfileStackParamList } from '@navigation/types';

type Nav = NativeStackNavigationProp<
  CustomerProfileStackParamList,
  'EditProfile'
>;

export const EditProfileScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const { user, setUser } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [contactNumber, setContactNumber] = useState(user?.phone ?? '');
  const [alternativeNumber, setAlternativeNumber] = useState(
    user?.alternative_number ?? '',
  );
  const [email, setEmail] = useState(user?.email ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  // New profile image (selfie) — only sent when changed.
  const [avatarFile, setAvatarFile] = useState<PickedFile | undefined>(
    undefined,
  );
  const [savedVisible, setSavedVisible] = useState(false);

  const {
    scrollRef,
    keyboardBottomPadding,
    registerTarget,
    scrollTargetIntoView,
  } = useKeyboardAwareScroll();

  const mutation = useMutation({
    mutationFn: async (payload: UpdateProfilePayload) =>
      authApi.updateCustomerProfile(payload),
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
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert('Name required', 'Please enter your name.');
      return;
    }
    mutation.mutate({
      name: trimmedName,
      contact_number: contactNumber.trim() || null,
      alternative_number: alternativeNumber.trim() || null,
      email: email.trim() || null,
      address: address.trim() || null,
      avatar: avatarFile
        ? {
            uri: avatarFile.uri,
            name: avatarFile.name,
            type: avatarFile.type,
          }
        : null,
    });
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            styles.content,
            {
              padding: theme.spacing.lg,
              gap: theme.spacing.lg,
              // Add keyboard-height room so lower fields can scroll above
              // the software keyboard on Android. iOS is handled by
              // automaticallyAdjustKeyboardInsets below.
              paddingBottom: keyboardBottomPadding + 32,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        >
          <Card>
            <Input
              label="Full name"
              value={name}
              onChangeText={setName}
              placeholder="Your full name"
              autoCapitalize="words"
              autoCorrect={false}
            />
            <Input
              label="Phone number"
              value={contactNumber}
              onChangeText={setContactNumber}
              placeholder="e.g. 01700000000"
              keyboardType="phone-pad"
            />
            <Input
              label="Alternative phone (optional)"
              value={alternativeNumber}
              onChangeText={setAlternativeNumber}
              placeholder="Optional second contact"
              keyboardType="phone-pad"
            />
            <Input
              label="Email (optional)"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
            />
            <View ref={registerTarget('address')} collapsable={false}>
              <Input
                label="Address"
                value={address}
                onChangeText={setAddress}
                placeholder="House, road, area, city"
                autoCapitalize="sentences"
                multiline
                onFocus={() => scrollTargetIntoView('address')}
              />
            </View>
          </Card>

          <Card>
            <SelfieField
              value={avatarFile}
              onChange={setAvatarFile}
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
