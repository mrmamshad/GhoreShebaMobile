import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { authApi } from '@api';
import type { ChangePasswordPayload } from '@api';
import { getApiErrorMessage } from '@shared/api';
import { Button, Card, Input, Screen } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { CustomerProfileStackParamList } from '@navigation/types';

type Nav = NativeStackNavigationProp<
  CustomerProfileStackParamList,
  'ChangePassword'
>;

export const ChangePasswordScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();

  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');

  const mutation = useMutation({
    mutationFn: async (payload: ChangePasswordPayload) =>
      authApi.changeCustomerPassword(payload),
    onSuccess: () => {
      Alert.alert('Password changed', 'Your password has been updated.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: err => {
      Alert.alert(
        'Could not update password',
        getApiErrorMessage(err, 'Could not update your password.'),
      );
    },
  });

  const submit = () => {
    if (next.length < 8) {
      Alert.alert(
        'Weak password',
        'New password must be at least 8 characters.',
      );
      return;
    }
    if (next !== confirm) {
      Alert.alert('Mismatch', 'New password and confirmation do not match.');
      return;
    }
    mutation.mutate({
      password: next,
      password_confirmation: confirm,
    });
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
            <Text style={[styles.hint, { color: theme.colors.textMuted }]}>
              Forgot your current password? No problem — you're signed in, so
              just set a new one below.
            </Text>
            <Input
              label="New password"
              value={next}
              onChangeText={setNext}
              placeholder="At least 8 characters"
              secureTextEntry
              autoCapitalize="none"
            />
            <Input
              label="Confirm new password"
              value={confirm}
              onChangeText={setConfirm}
              placeholder="Re-enter new password"
              secureTextEntry
              autoCapitalize="none"
            />
          </Card>

          <Button
            title="Update password"
            onPress={submit}
            loading={mutation.isPending}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  hint: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
    letterSpacing: 0.2,
  },
});
