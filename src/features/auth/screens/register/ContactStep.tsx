import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Input, PhoneInputField } from '@shared/components';
import { useTheme } from '@shared/theme';

import type { RegistrationFormState } from './types';

interface Props {
  form: RegistrationFormState;
  fieldErrors: Record<string, string>;
  onChange: <K extends keyof RegistrationFormState>(
    key: K,
    value: RegistrationFormState[K],
  ) => void;
}

/**
 * Step 2 — contact + address + emergency contact.
 *
 * All fields are optional in the mobile client. The web admin panel
 * captures much more (division / district / upazila / bank details) but
 * we keep the mobile onboarding lean and let the admin fill in the rest
 * after verification if needed.
 */
export const ContactStep: React.FC<Props> = ({
  form,
  fieldErrors,
  onChange,
}) => {
  const { t } = useTranslation();
  const { theme } = useTheme();

  return (
    <View>
      <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
        {t('register.contact.helper')}
      </Text>

      <Input
        label={t('register.contact.addressLine1')}
        value={form.addressLine1}
        onChangeText={value => onChange('addressLine1', value)}
        placeholder={t('register.contact.addressLine1Placeholder')}
        autoCapitalize="words"
        autoComplete="address-line1"
        textContentType="streetAddressLine1"
        error={fieldErrors.address_line_1}
      />
      <Input
        label={t('register.contact.addressLine2')}
        value={form.addressLine2}
        onChangeText={value => onChange('addressLine2', value)}
        placeholder={t('register.contact.addressLine2Placeholder')}
        autoCapitalize="words"
        autoComplete="address-line2"
        textContentType="streetAddressLine2"
        error={fieldErrors.address_line_2}
      />
      <Input
        label={t('register.contact.city')}
        value={form.city}
        onChangeText={value => onChange('city', value)}
        placeholder={t('register.contact.cityPlaceholder')}
        autoCapitalize="words"
        autoComplete="postal-address-locality"
        textContentType="addressCity"
        error={fieldErrors.city}
      />

      <View
        style={[
          styles.groupDivider,
          { backgroundColor: theme.colors.border },
        ]}
      />

      <Input
        label={t('register.contact.emergencyName')}
        value={form.emergencyName}
        onChangeText={value => onChange('emergencyName', value)}
        placeholder={t('register.contact.emergencyNamePlaceholder')}
        autoCapitalize="words"
        error={fieldErrors.emergency_contact_name}
      />
      <Input
        label={t('register.contact.emergencyRelationship')}
        value={form.emergencyRelationship}
        onChangeText={value => onChange('emergencyRelationship', value)}
        placeholder={t('register.contact.emergencyRelationshipPlaceholder')}
        autoCapitalize="words"
        error={fieldErrors.emergency_contact_relationship}
      />
      <PhoneInputField
        label={t('register.contact.emergencyPhone')}
        value={form.emergencyPhone}
        onChange={value => onChange('emergencyPhone', value)}
        placeholder={t('register.contact.emergencyPhonePlaceholder')}
        error={fieldErrors.emergency_contact_number}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  helper: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  groupDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
    opacity: 0.6,
  },
});
