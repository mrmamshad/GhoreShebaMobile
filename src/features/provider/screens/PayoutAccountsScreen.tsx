import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';

import {
  PayoutAccountFields,
  findPayoutProblem,
  isPayoutFilled,
  payoutPayload,
  type PayoutAccounts,
  type PayoutMethod,
} from '@features/payout';
import {
  usePayoutAccounts,
  useSavePayoutAccounts,
} from '@features/provider/hooks';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  ErrorState,
  LoadingSpinner,
  Screen,
} from '@shared/components';
import { useTheme } from '@shared/theme';

const HEADER_HEIGHT = 56;

/** Saved bKash / Nagad / bank details that pre-fill the withdrawal form. */
export const PayoutAccountsScreen: React.FC = () => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const saved = usePayoutAccounts();
  const save = useSavePayoutAccounts();

  // Unsaved edits on top of what the server returned.
  const [edits, setEdits] = useState<PayoutAccounts>({});
  const [pickedMethod, setPickedMethod] = useState<PayoutMethod | null>(null);
  const [pickedDefault, setPickedDefault] = useState<PayoutMethod | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!saved.data) {
    return (
      <Screen>
        {saved.isError ? (
          <ErrorState
            message={getApiErrorMessage(saved.error)}
            onRetry={() => saved.refetch()}
          />
        ) : (
          <LoadingSpinner />
        )}
      </Screen>
    );
  }

  const accounts: PayoutAccounts = { ...saved.data.accounts, ...edits };
  const method = pickedMethod ?? saved.data.default_method ?? 'bkash';
  const defaultMethod = pickedDefault ?? saved.data.default_method ?? method;
  const isDefault = defaultMethod === method;

  const submit = () => {
    const problem = findPayoutProblem(accounts);
    if (problem) {
      setPickedMethod(problem.method);
      setError(t(problem.error));
      return;
    }
    setError(null);
    save.mutate(
      {
        payout_accounts: payoutPayload(accounts),
        default_payout_method: defaultMethod,
      },
      {
        onSuccess: () => {
          Toast.show({
            type: 'success',
            text1: t('payout.saved'),
            text2: t('payout.savedMessage'),
          });
          navigation.goBack();
        },
        onError: err => setError(getApiErrorMessage(err)),
      },
    );
  };

  return (
    <Screen edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={insets.top + HEADER_HEIGHT}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={{
            padding: theme.spacing.lg,
            gap: theme.spacing.lg,
            // Clear the floating WhatsApp / SOS buttons.
            paddingBottom: 140,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <Card>
            <Text style={[styles.hint, { color: theme.colors.textMuted }]}>
              {t('payout.profileHelper')}
            </Text>
            <PayoutAccountFields
              method={method}
              onMethodChange={next => {
                setPickedMethod(next);
                setError(null);
              }}
              accounts={accounts}
              onChange={(key, details) => {
                setEdits(prev => ({ ...prev, [key]: details }));
                setError(null);
              }}
            />
            {isPayoutFilled(accounts[method]) ? (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: isDefault }}
                onPress={() => setPickedDefault(method)}
                style={styles.mainRow}
              >
                <View
                  style={[
                    styles.radio,
                    {
                      borderColor: isDefault
                        ? theme.colors.primary
                        : theme.colors.border,
                    },
                  ]}
                >
                  {isDefault ? (
                    <View
                      style={[
                        styles.radioDot,
                        { backgroundColor: theme.colors.primary },
                      ]}
                    />
                  ) : null}
                </View>
                <Text style={[styles.mainText, { color: theme.colors.text }]}>
                  {t('payout.makeMain', { method: t(`payout.${method}`) })}
                </Text>
              </Pressable>
            ) : null}
            {error ? (
              <Text style={[styles.error, { color: theme.colors.danger }]}>
                {error}
              </Text>
            ) : null}
          </Card>

          <Button
            title={t('payout.save')}
            onPress={submit}
            loading={save.isPending}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hint: { fontSize: 13, lineHeight: 18, marginBottom: 14 },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  mainText: { flex: 1, fontSize: 14, fontWeight: '500' },
  error: { fontSize: 13, marginTop: 8 },
});
