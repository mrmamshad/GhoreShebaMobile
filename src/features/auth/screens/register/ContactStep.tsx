import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Input,
  LocationHierarchyPicker,
  PhoneInputField,
  ServiceAreaPicker,
} from '@shared/components';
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
 * Step 2 — hierarchical location (Division -> District -> Thana/Upazila)
 * + street address + emergency contact.
 */
export const ContactStep: React.FC<Props> = ({
  form,
  fieldErrors,
  onChange,
}) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const isPartner = form.providerType === 'partner';

  return (
    <View>
      <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
        {t('register.contact.helper')}
      </Text>

      <LocationHierarchyPicker
        value={{
          divisionId: form.divisionId,
          divisionName: form.divisionName,
          districtId: form.districtId,
          districtName: form.districtName,
          upazilaId: form.upazilaId,
          upazilaName: form.upazilaName,
        }}
        onChange={next => {
          onChange('divisionId', next.divisionId);
          onChange('divisionName', next.divisionName);
          onChange('districtId', next.districtId);
          onChange('districtName', next.districtName);
          onChange('upazilaId', next.upazilaId);
          onChange('upazilaName', next.upazilaName);
          if (next.upazilaName || next.districtName) {
            onChange('city', next.upazilaName || next.districtName);
          }
        }}
        divisionError={fieldErrors.division_id}
        districtError={fieldErrors.district_id}
        upazilaError={fieldErrors.upazila_id}
      />

      <ServiceAreaPicker
        selectedIds={form.serviceAreaIds}
        onChange={(ids, names) => {
          onChange('serviceAreaIds', ids);
          onChange('serviceAreaNames', names);
        }}
        error={fieldErrors.service_area_ids}
      />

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
        label={
          isPartner
            ? t('register.contact.partnerContactName')
            : t('register.contact.emergencyName')
        }
        value={form.emergencyName}
        onChangeText={value => onChange('emergencyName', value)}
        placeholder={
          isPartner
            ? t('register.contact.partnerContactNamePlaceholder')
            : t('register.contact.emergencyNamePlaceholder')
        }
        autoCapitalize="words"
        error={fieldErrors.emergency_contact_name}
      />
      <Input
        label={
          isPartner
            ? t('register.contact.partnerContactRole')
            : t('register.contact.emergencyRelationship')
        }
        value={form.emergencyRelationship}
        onChangeText={value => onChange('emergencyRelationship', value)}
        placeholder={
          isPartner
            ? t('register.contact.partnerContactRolePlaceholder')
            : t('register.contact.emergencyRelationshipPlaceholder')
        }
        autoCapitalize="words"
        error={fieldErrors.emergency_contact_relationship}
      />
      <PhoneInputField
        label={
          isPartner
            ? t('register.contact.partnerContactPhone')
            : t('register.contact.emergencyPhone')
        }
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
