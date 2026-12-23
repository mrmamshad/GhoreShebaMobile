import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Input } from '@shared/components';
import { useTheme } from '@shared/theme';

import {
  EMPTY_PAYOUT_DETAILS,
  PAYOUT_METHODS,
  payoutError,
  type PayoutAccounts,
  type PayoutDetails,
  type PayoutMethod,
} from './payoutAccounts';

interface Props {
  method: PayoutMethod;
  onMethodChange: (method: PayoutMethod) => void;
  accounts: PayoutAccounts;
  onChange: (method: PayoutMethod, details: PayoutDetails) => void;
}

const isComplete = (method: PayoutMethod, details?: PayoutDetails): boolean =>
  !!details && payoutError(method, details) === null;

/** bKash / Nagad / Bank selector plus the fields of the selected method. */
export const PayoutAccountFields: React.FC<Props> = ({
  method,
  onMethodChange,
  accounts,
  onChange,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const details = accounts[method] ?? EMPTY_PAYOUT_DETAILS;
  const isBank = method === 'bank';

  const field = (key: keyof PayoutDetails) => ({
    value: details[key],
    onChangeText: (value: string) =>
      onChange(method, { ...details, [key]: value }),
  });

  return (
    <View>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>
        {t('payout.method')}
      </Text>
      <View style={styles.row}>
        {PAYOUT_METHODS.map(key => {
          const active = method === key;
          const color = active ? theme.colors.primary : theme.colors.text;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onMethodChange(key)}
              style={[
                styles.chip,
                {
                  borderColor: active
                    ? theme.colors.primary
                    : theme.colors.border,
                  backgroundColor: active
                    ? theme.colors.primary + '12'
                    : theme.colors.surface,
                },
              ]}
            >
              <Text style={[styles.chipText, { color }]}>
                {t(`payout.${key}`)}
                {isComplete(key, accounts[key]) ? ' ✓' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isBank ? (
        <>
          <Input
            label={t('payout.bankName')}
            placeholder={t('payout.bankNamePlaceholder')}
            autoCapitalize="words"
            maxLength={100}
            {...field('bank_name')}
          />
          <Input
            label={t('payout.holder')}
            autoCapitalize="words"
            maxLength={100}
            {...field('account_name')}
          />
          <Input
            label={t('payout.bankAccount')}
            autoCapitalize="none"
            maxLength={50}
            {...field('account_number')}
          />
          <Input
            label={t('payout.branch')}
            autoCapitalize="words"
            maxLength={100}
            {...field('branch_name')}
          />
          <Input
            label={t('payout.routing')}
            keyboardType="number-pad"
            maxLength={20}
            {...field('routing_number')}
          />
        </>
      ) : (
        <>
          <Input
            label={t('payout.mobileNumber', { method: t(`payout.${method}`) })}
            placeholder="01XXXXXXXXX"
            keyboardType="number-pad"
            maxLength={20}
            {...field('account_number')}
          />
          <Input
            label={t('payout.accountName')}
            autoCapitalize="words"
            maxLength={100}
            {...field('account_name')}
          />
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
    marginBottom: 6,
  },
  row: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  chip: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
});
