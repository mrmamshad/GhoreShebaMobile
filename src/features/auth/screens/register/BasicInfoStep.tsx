import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Input, PhoneInputField } from '@shared/components';
import { useTheme } from '@shared/theme';

import { DateOfBirthField } from '../../components/DateOfBirthField';
import { RegistrationTypeField } from '../../components/RegistrationTypeField';

import type { Gender, ProviderType, RegistrationFormState } from './types';

interface Props {
  form: RegistrationFormState;
  fieldErrors: Record<string, string>;
  onChange: <K extends keyof RegistrationFormState>(
    key: K,
    value: RegistrationFormState[K],
  ) => void;
}

/**
 * Step 1 of the provider registration wizard: identity + credentials.
 * All fields are required except `dateOfBirth` which the admin can fill
 * in from the web panel later if the user skips it here.
 */
export const BasicInfoStep: React.FC<Props> = ({
  form,
  fieldErrors,
  onChange,
}) => {
  const { t } = useTranslation();
  const { theme } = useTheme();

  const providerTypes: {
    key: ProviderType;
    label: string;
    subtitle: string;
  }[] = [
    {
      key: 'provider',
      label: t('register.basic.providerTypeProvider'),
      subtitle: t('register.basic.providerTypeProviderSub'),
    },
    {
      key: 'partner',
      label: t('register.basic.providerTypePartner'),
      subtitle: t('register.basic.providerTypePartnerSub'),
    },
  ];

  // male/female only — no "other" (product requirement, mirrors the
  // customer registration gender options).
  const genders: { key: Gender; label: string }[] = [
    { key: 'male', label: t('register.basic.genderMale') },
    { key: 'female', label: t('register.basic.genderFemale') },
  ];

  const isPartner = form.providerType === 'partner';

  return (
    <View>
      <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
        {t('register.basic.helper')}
      </Text>

      {/* Account type — Service Provider (individual) vs Service Partner (organisation) */}
      <Text style={[styles.groupLabel, { color: theme.colors.textMuted }]}>
        {t('register.basic.providerType')}
      </Text>
      <View style={styles.typeRow}>
        {providerTypes.map(option => {
          const active = form.providerType === option.key;
          return (
            <Pressable
              key={option.key}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => onChange('providerType', option.key)}
              style={({ pressed }) => [
                styles.typeCard,
                {
                  borderRadius: theme.radius.md,
                  borderColor: active
                    ? theme.colors.primary
                    : theme.colors.border,
                  backgroundColor: active
                    ? theme.colors.primary
                    : theme.colors.surface,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.typeTitle,
                  {
                    color: active
                      ? theme.colors.textOnBrand
                      : theme.colors.text,
                  },
                ]}
              >
                {option.label}
              </Text>
              <Text
                style={[
                  styles.typeSubtitle,
                  {
                    color: active
                      ? theme.colors.textOnBrand
                      : theme.colors.textMuted,
                    opacity: active ? 0.9 : 1,
                  },
                ]}
              >
                {option.subtitle}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {fieldErrors.provider_type ? (
        <Text style={[styles.fieldError, { color: theme.colors.danger }]}>
          {fieldErrors.provider_type}
        </Text>
      ) : null}

      <View style={{ height: 14 }} />

      <Input
        label={
          isPartner
            ? t('register.basic.partnerName')
            : t('register.basic.fullName')
        }
        value={form.name}
        onChangeText={value => onChange('name', value)}
        placeholder={
          isPartner
            ? t('register.basic.partnerNamePlaceholder')
            : t('register.basic.fullNamePlaceholder')
        }
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        error={fieldErrors.name}
      />
      <Input
        label={t('register.basic.email')}
        value={form.email}
        onChangeText={value => onChange('email', value)}
        placeholder={t('register.basic.emailPlaceholder')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        error={fieldErrors.email}
      />
      <PhoneInputField
        label={t('register.basic.phone')}
        value={form.phone}
        onChange={value => onChange('phone', value)}
        placeholder={t('register.basic.phonePlaceholder')}
        error={fieldErrors.phone}
      />

      {/*
        Registration types — placed right after phone (per client
        preference) so the user picks their service capabilities before
        being asked for credentials. Multi-select: they can offer more
        than one service (e.g. Caregiver + Nursing). Backend expects
        a JSON array on `employees.registration_types`; the wire format
        is `registration_types[]` multipart entries (see
        `RegisterProviderScreen.buildFormData`).
      */}
      <RegistrationTypeField
        label={t('register.basic.registrationType')}
        placeholder={t('register.basic.registrationTypePlaceholder')}
        value={form.registrationTypes}
        onChange={value => onChange('registrationTypes', value)}
        error={fieldErrors.registration_types}
      />

      <Input
        label={t('register.basic.password')}
        value={form.password}
        onChangeText={value => onChange('password', value)}
        placeholder={t('register.basic.passwordPlaceholder')}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password-new"
        textContentType="newPassword"
        error={fieldErrors.password}
      />
      <Input
        label={t('register.basic.confirmPassword')}
        value={form.passwordConfirmation}
        onChangeText={value => onChange('passwordConfirmation', value)}
        placeholder={t('register.basic.confirmPasswordPlaceholder')}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password-new"
        textContentType="newPassword"
      />

      {!isPartner ? (
        <>
          {/* Gender — segmented pill because there are only two fixed
              options and a native picker would feel over-engineered here. */}
          <Text style={[styles.groupLabel, { color: theme.colors.textMuted }]}>
            {t('register.basic.gender')}
          </Text>
          <View style={styles.genderRow}>
            {genders.map(option => {
              const active = form.gender === option.key;
              return (
                <Pressable
                  key={option.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => onChange('gender', option.key)}
                  style={({ pressed }) => [
                    styles.genderPill,
                    {
                      borderRadius: theme.radius.pill,
                      borderColor: active
                        ? theme.colors.primary
                        : theme.colors.border,
                      backgroundColor: active
                        ? theme.colors.primary
                        : 'transparent',
                      opacity: pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.genderText,
                      {
                        color: active
                          ? theme.colors.textOnBrand
                          : theme.colors.text,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ height: 12 }} />

          {/*
            DOB is captured via a dedicated DateOfBirthField that wraps the
            native OS date picker. Value on the wire stays ISO
            `YYYY-MM-DD` (Laravel `date` cast), but the trigger button
            renders `DD/MM/YYYY` for readability — matches the Bangladeshi
            convention seen everywhere from NID cards to admin forms.
          */}
          <DateOfBirthField
            label={t('register.basic.dob')}
            value={form.dateOfBirth}
            onChange={value => onChange('dateOfBirth', value)}
            placeholder={t('register.basic.dobPlaceholder')}
            error={fieldErrors.date_of_birth}
          />

          <Text style={[styles.groupLabel, { color: theme.colors.text }]}>
            {t('register.basic.bloodGroup')}
          </Text>
          <View style={styles.genderRow}>
            {(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const).map(
              bg => {
                const selected = form.bloodGroup === bg;
                return (
                  <Pressable
                    key={bg}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => onChange('bloodGroup', selected ? '' : bg)}
                    style={[
                      styles.genderPill,
                      {
                        borderRadius: theme.radius.pill,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.border,
                        backgroundColor: selected
                          ? theme.colors.primary + '15'
                          : theme.colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.genderText,
                        {
                          color: selected
                            ? theme.colors.primary
                            : theme.colors.text,
                          fontWeight: selected ? '600' : '400',
                        },
                      ]}
                    >
                      {bg}
                    </Text>
                  </Pressable>
                );
              },
            )}
          </View>
        </>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  helper: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 8,
    marginTop: 2,
    letterSpacing: 0.2,
  },
  genderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  genderPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1.5,
  },
  genderText: {
    fontSize: 13,
    letterSpacing: 0.2,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  typeCard: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1.5,
  },
  typeTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  typeSubtitle: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  fieldError: {
    fontSize: 12,
    marginTop: 6,
  },
});
