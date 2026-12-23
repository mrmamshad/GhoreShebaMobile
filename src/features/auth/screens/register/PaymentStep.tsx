import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { PayoutAccountFields } from '@features/payout';
import { useTheme } from '@shared/theme';

import type { RegistrationFormState } from './types';

interface Props {
  form: RegistrationFormState;
  onChange: <K extends keyof RegistrationFormState>(
    key: K,
    value: RegistrationFormState[K],
  ) => void;
}

/**
 * Step 4 — where the provider wants to receive their earnings. Optional; it
 * pre-fills the withdrawal form and can be changed later from the profile.
 */
export const PaymentStep: React.FC<Props> = ({ form, onChange }) => {
  const { t } = useTranslation();
  const { theme } = useTheme();

  return (
    <View>
      <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
        {t('payout.registerHelper')}
      </Text>
      <PayoutAccountFields
        method={form.payoutMethod}
        onMethodChange={method => onChange('payoutMethod', method)}
        accounts={form.payoutAccounts}
        onChange={(method, details) =>
          onChange('payoutAccounts', {
            ...form.payoutAccounts,
            [method]: details,
          })
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  helper: { fontSize: 13, lineHeight: 18, marginBottom: 14 },
});
