import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAuth } from '@features/auth';
import { getApiErrorMessage } from '@shared/api';
import { Button, Card, Input, PhoneInputField, Screen } from '@shared/components';
import { logger } from '@shared/lib';
import { useTheme } from '@shared/theme';

import { DateOfBirthField } from '../components/DateOfBirthField';
import { DocumentPickerField } from '../components/DocumentPickerField';
import { SelfieField } from '../components/SelfieField';
import { TermsAgreementSection } from '../components/TermsAgreementSection';
import type { Gender, PickedFile } from './register/types';

import type { AuthStackParamList } from '../../../navigation/types';

/**
 * Service Seeker (customer) self-registration screen.
 *
 * ## Contract
 *
 * The backend (`CustomerAuthController::register`) now gates every mobile
 * signup behind admin verification:
 *
 *   1. Customer fills in basic details + uploads an NID scan + captures a
 *      live selfie.
 *   2. `POST /api/customer/register` (multipart) creates the account with
 *      `is_verified = false`, `status = 'inactive'`. No auth token is
 *      returned.
 *   3. Admin approves / rejects from the web panel
 *      (`/customers/pending-registrations`). Login is blocked until
 *      approval, mirroring the provider flow.
 *
 * ## UX notes
 *
 * - Two-step wizard (Basic → Documents) — deliberately shorter than the
 *   provider wizard because customers only submit two artefacts.
 * - Reuses the exact same `SelfieField` + `DocumentPickerField` widgets
 *   the provider flow uses, so behaviour (camera capture with gallery
 *   fallback, 5 MB cap, mime allow-list) stays consistent.
 * - On success, navigates to the shared `PendingVerification` screen so
 *   the customer sees exactly the same "waiting for admin" surface a
 *   provider does.
 */

type Props = NativeStackScreenProps<AuthStackParamList, 'RegisterCustomer'>;

/**
 * Local email + phone regexes. Server validates authoritatively; these
 * only exist to catch obviously-invalid input before the round-trip.
 * Phone is intentionally international (country-code dropdown in the
 * PhoneInputField): +<code><digits>, 8–15 digits total.
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isValidPhone = (s: string) => /^\+?\d{8,15}$/.test(s.replace(/[\s-]/g, ''));
const isValidEmail = (s: string) => EMAIL_RE.test(s);

type StepKey = 'basic' | 'documents';
const STEPS: StepKey[] = ['basic', 'documents'];

export const RegisterCustomerScreen: React.FC<Props> = ({ navigation }) => {
  const { registerCustomer } = useAuth();
  const { theme } = useTheme();
  const { t } = useTranslation();
  const scrollRef = useRef<ScrollView>(null);

  const [step, setStep] = useState<0 | 1>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // ---------- Step 1: basic info ----------
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [nidNumber, setNidNumber] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');

  // ---------- Step 2: documents ----------
  // NIDs in Bangladesh have material information on both faces, so we
  // capture the front (photo + basic details) and back (address +
  // signature) as two separate uploads. Admins compare the two against
  // the live selfie during verification.
  // T&C agreement — required before Submit is enabled on step 2.
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const [nidFrontFile, setNidFrontFile] = useState<PickedFile | undefined>(
    undefined,
  );
  const [nidBackFile, setNidBackFile] = useState<PickedFile | undefined>(
    undefined,
  );
  const [selfieFile, setSelfieFile] = useState<PickedFile | undefined>(
    undefined,
  );

  const trimmedName = name.trim();
  const trimmedPhone = phone.trim();
  const trimmedEmail = email.trim();
  const trimmedAddress = address.trim();
  const trimmedNidNumber = nidNumber.trim();

  /** Basic-info step validator — returns the first user-facing error, or null. */
  const basicStepError = useMemo<string | null>(() => {
    if (!trimmedName) return t('customerRegister.errors.nameRequired');
    if (trimmedName.length < 2) {
      return t('customerRegister.errors.nameTooShort');
    }
    if (!gender) return t('customerRegister.errors.genderRequired');
    if (!trimmedPhone) return t('customerRegister.errors.phoneRequired');
    if (!isValidPhone(trimmedPhone)) {
      return t('customerRegister.errors.phoneInvalid');
    }
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      return t('customerRegister.errors.emailInvalid');
    }
    if (!password) return t('customerRegister.errors.passwordRequired');
    if (password.length < 6) {
      return t('customerRegister.errors.passwordTooShort');
    }
    if (password !== passwordConfirmation) {
      return t('customerRegister.errors.passwordMismatch');
    }
    return null;
  }, [
    trimmedName,
    gender,
    trimmedPhone,
    trimmedEmail,
    password,
    passwordConfirmation,
    t,
  ]);

  /** Documents step validator — front + back + selfie are all required. */
  const documentsStepError = useMemo<string | null>(() => {
    if (!nidFrontFile) return t('customerRegister.errors.nidFrontRequired');
    if (!nidBackFile) return t('customerRegister.errors.nidBackRequired');
    if (!selfieFile) return t('customerRegister.errors.selfieRequired');
    return null;
  }, [nidFrontFile, nidBackFile, selfieFile, t]);

  const currentStepError = step === 0 ? basicStepError : documentsStepError;

  // On the final step the T&C checkbox must also be ticked before we
  // let the user submit — see the TermsAgreementSection rendered under
  // the documents step below.
  const canGoNext =
    !submitting && !currentStepError && (step === 0 || agreedToTerms);

  const handleNext = () => {
    if (!canGoNext) return;
    setError(null);
    setFieldErrors({});
    if (step === 0) {
      setStep(1);
    } else {
      void handleSubmit();
    }
  };

  const handleBackStep = () => {
    setError(null);
    if (step === 0) {
      navigation.goBack();
    } else {
      setStep(0);
    }
  };

  /**
   * Build the multipart body posted to `POST /api/customer/register`.
   * File slots (`nid`, `selfie`) use React Native's `{ uri, name, type }`
   * object convention that the axios form serializer + Android/iOS
   * networking stacks both understand as a file part.
   */
  const buildFormData = (): FormData => {
    const data = new FormData();
    data.append('name', trimmedName);
    if (gender) data.append('gender', gender);
    if (dateOfBirth) data.append('date_of_birth', dateOfBirth);
    data.append('phone', trimmedPhone);
    if (trimmedEmail) data.append('email', trimmedEmail);
    if (trimmedAddress) data.append('address', trimmedAddress);
    if (trimmedNidNumber) data.append('nid_number', trimmedNidNumber);
    data.append('password', password);
    data.append('password_confirmation', passwordConfirmation);

    if (nidFrontFile) {
      data.append('nid_front', {
        uri: nidFrontFile.uri,
        name: nidFrontFile.name,
        type: nidFrontFile.type,
      } as unknown as Blob);
    }

    if (nidBackFile) {
      data.append('nid_back', {
        uri: nidBackFile.uri,
        name: nidBackFile.name,
        type: nidBackFile.type,
      } as unknown as Blob);
    }

    if (selfieFile) {
      data.append('selfie', {
        uri: selfieFile.uri,
        name: selfieFile.name,
        type: selfieFile.type,
      } as unknown as Blob);
    }

    return data;
  };

  const handleSubmit = async () => {
    setError(null);
    setFieldErrors({});
    setSubmitting(true);
    try {
      await registerCustomer(buildFormData());
      logger.info('customer_register_success', { phone: trimmedPhone });
      // Same landing screen as the provider flow so the customer knows
      // exactly what to expect (admin approval before login).
      navigation.replace('PendingVerification', {
        source: 'register',
        email: trimmedEmail || undefined,
      });
    } catch (err: unknown) {
      logger.warn('customer_register_failed', { phone: trimmedPhone });
      const laravelErrors = (
        err as {
          response?: { data?: { errors?: Record<string, string[]> } };
        }
      )?.response?.data?.errors;
      if (laravelErrors) {
        const flattened: Record<string, string> = {};
        for (const [field, msgs] of Object.entries(laravelErrors)) {
          if (Array.isArray(msgs) && msgs[0]) flattened[field] = msgs[0];
        }
        setFieldErrors(flattened);
        // If a documents-step field is the offender, bounce back to
        // that step so the user can see the file inputs highlighted.
        if (flattened.nid_front || flattened.nid_back || flattened.selfie) {
          setStep(1);
        } else if (
          flattened.name ||
          flattened.phone ||
          flattened.email ||
          flattened.password
        ) {
          setStep(0);
        }
      }
      setError(getApiErrorMessage(err, t('customerRegister.genericError')));
    } finally {
      setSubmitting(false);
    }
  };

  const stepTitle =
    step === 0
      ? t('customerRegister.step.basic')
      : t('customerRegister.step.documents');

  return (
    <Screen>
      <KeyboardAvoidingView
        // Edge-to-edge on Android ignores adjustResize, so padding is
        // needed on both platforms to lift the focused field above the
        // keyboard. Same pattern as LoginScreen.
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
        style={styles.flex}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          // Only iOS keeps the drag-to-dismiss gesture. On Android it
          // dismisses the keyboard the moment the user scrolls while
          // typing — annoying mid-password. Android keyboard stays put.
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
          showsVerticalScrollIndicator={false}
        >
          {/* Header: back arrow + title + step indicator */}
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              hitSlop={8}
              onPress={handleBackStep}
              style={styles.backBtn}
            >
              <Text style={[styles.backGlyph, { color: theme.colors.text }]}>
                ←
              </Text>
            </Pressable>
            <View style={styles.headerTitleBlock}>
              <Text
                style={[
                  styles.title,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.sizes?.xl ?? 22,
                    fontWeight: theme.typography.weights.bold,
                  },
                ]}
              >
                {t('customerRegister.title')}
              </Text>
              <Text
                style={[
                  styles.stepIndicator,
                  { color: theme.colors.textMuted },
                ]}
              >
                {t('customerRegister.stepIndicator', {
                  current: step + 1,
                  total: STEPS.length,
                  name: stepTitle,
                })}
              </Text>
            </View>
          </View>

          <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
            {t('customerRegister.subtitle')}
          </Text>

          {/* Quick switch to Provider registration */}
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.replace('RegisterProvider')}
            style={[
              styles.switchRoleBanner,
              {
                backgroundColor: `${theme.colors.primary}10`,
                borderColor: `${theme.colors.primary}30`,
              },
            ]}
          >
            <Text
              style={[
                styles.switchRoleText,
                { color: theme.colors.primary },
              ]}
            >
              সেবা প্রদানকারী (Provider) হিসেবে যুক্ত হতে চান?{' '}
              <Text style={{ fontWeight: '700', textDecorationLine: 'underline' }}>
                এখানে ট্যাপ করুন →
              </Text>
            </Text>
          </Pressable>

          <Card style={styles.card}>
            {error ? (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: `${theme.colors.danger}14`,
                    borderRadius: theme.radius.md,
                    borderLeftWidth: 3,
                    borderLeftColor: theme.colors.danger,
                  },
                ]}
              >
                <Text
                  style={[styles.errorText, { color: theme.colors.danger }]}
                >
                  {error}
                </Text>
              </View>
            ) : null}

            {step === 0 ? (
              <>
                <Input
                  label={t('customerRegister.fullName')}
                  value={name}
                  onChangeText={setName}
                  placeholder={t('customerRegister.fullNamePlaceholder')}
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                  importantForAutofill="yes"
                  error={fieldErrors.name}
                />

                {/* Gender — male/female only (no "other"), per product
                    requirement. Segmented pills mirror the provider flow. */}
                <Text
                  style={[styles.groupLabel, { color: theme.colors.textMuted }]}
                >
                  {t('customerRegister.gender')}
                </Text>
                <View style={styles.genderRow}>
                  {(
                    [
                      { key: 'male', label: t('customerRegister.genderMale') },
                      {
                        key: 'female',
                        label: t('customerRegister.genderFemale'),
                      },
                    ] as const
                  ).map(option => {
                    const active = gender === option.key;
                    return (
                      <Pressable
                        key={option.key}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => setGender(option.key)}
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

                <DateOfBirthField
                  label={t('customerRegister.dob')}
                  value={dateOfBirth}
                  onChange={setDateOfBirth}
                  placeholder={t('customerRegister.dobPlaceholder')}
                  error={fieldErrors.date_of_birth}
                />

                <PhoneInputField
                  label={t('customerRegister.phone')}
                  value={phone}
                  onChange={setPhone}
                  placeholder={t('customerRegister.phonePlaceholder')}
                  error={fieldErrors.phone}
                />

                <Input
                  label={t('customerRegister.email')}
                  value={email}
                  onChangeText={setEmail}
                  placeholder={t('customerRegister.emailPlaceholder')}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  textContentType="emailAddress"
                  importantForAutofill="yes"
                  error={fieldErrors.email}
                />
                <Text
                  style={[styles.helperHint, { color: theme.colors.textMuted }]}
                >
                  {t('customerRegister.helperEmailOrPhoneLogin')}
                </Text>

                <Input
                  label={t('customerRegister.address')}
                  value={address}
                  onChangeText={setAddress}
                  placeholder={t('customerRegister.addressPlaceholder')}
                  multiline
                  error={fieldErrors.address}
                />

                <Input
                  label={t('customerRegister.password')}
                  value={password}
                  onChangeText={setPassword}
                  placeholder={t('customerRegister.passwordPlaceholder')}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="password-new"
                  textContentType="newPassword"
                  importantForAutofill="yes"
                  error={fieldErrors.password}
                  onFocus={() =>
                    scrollRef.current?.scrollToEnd({ animated: true })
                  }
                />

                <Input
                  label={t('customerRegister.passwordConfirmation')}
                  value={passwordConfirmation}
                  onChangeText={setPasswordConfirmation}
                  placeholder={t(
                    'customerRegister.passwordConfirmationPlaceholder',
                  )}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="password-new"
                  textContentType="newPassword"
                  importantForAutofill="yes"
                  onFocus={() =>
                    scrollRef.current?.scrollToEnd({ animated: true })
                  }
                />
              </>
            ) : (
              <>
                <Input
                  label={t('customerRegister.nidNumber')}
                  value={nidNumber}
                  onChangeText={setNidNumber}
                  placeholder={t('customerRegister.nidNumberPlaceholder')}
                  keyboardType="number-pad"
                  autoCapitalize="none"
                  error={fieldErrors.nid_number}
                />

                <DocumentPickerField
                  label={t('customerRegister.nidFrontUpload')}
                  value={nidFrontFile}
                  onChange={setNidFrontFile}
                />
                {fieldErrors.nid_front ? (
                  <Text
                    style={[styles.inlineError, { color: theme.colors.danger }]}
                  >
                    {fieldErrors.nid_front}
                  </Text>
                ) : null}

                <DocumentPickerField
                  label={t('customerRegister.nidBackUpload')}
                  value={nidBackFile}
                  onChange={setNidBackFile}
                />
                {fieldErrors.nid_back ? (
                  <Text
                    style={[styles.inlineError, { color: theme.colors.danger }]}
                  >
                    {fieldErrors.nid_back}
                  </Text>
                ) : null}

                <SelfieField value={selfieFile} onChange={setSelfieFile} />
                {fieldErrors.selfie ? (
                  <Text
                    style={[styles.inlineError, { color: theme.colors.danger }]}
                  >
                    {fieldErrors.selfie}
                  </Text>
                ) : null}

                <View style={{ height: 4 }} />
                <TermsAgreementSection
                  kind="service_seeker"
                  agreed={agreedToTerms}
                  onAgreedChange={setAgreedToTerms}
                />
              </>
            )}

            <View style={{ height: 8 }} />

            <Button
              title={
                step === 0
                  ? t('customerRegister.next')
                  : t('customerRegister.submit')
              }
              size="lg"
              onPress={handleNext}
              loading={submitting}
              disabled={!canGoNext}
            />

            <View style={styles.altBlock}>
              <View
                style={[
                  styles.divider,
                  { backgroundColor: theme.colors.border },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => navigation.popToTop()}
                hitSlop={8}
                style={styles.altCta}
              >
                <Text
                  style={[styles.altCtaText, { color: theme.colors.primary }]}
                >
                  {t('customerRegister.alreadyHaveAccount')}
                </Text>
              </Pressable>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  backBtn: { paddingRight: 12, paddingVertical: 6 },
  backGlyph: { fontSize: 24, fontWeight: '600' },
  headerTitleBlock: { flex: 1 },
  title: { flex: 0 },
  stepIndicator: { marginTop: 2, fontSize: 12 },
  subtitle: { fontSize: 14, marginBottom: 16, lineHeight: 20 },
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
    marginBottom: 14,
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
  switchRoleBanner: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRoleText: {
    fontSize: 12,
    textAlign: 'center',
  },
  card: { padding: 20 },
  errorBanner: { padding: 12, marginBottom: 12 },
  errorText: { fontSize: 13, fontWeight: '500' },
  altBlock: { marginTop: 16 },
  divider: { height: 1, marginBottom: 12 },
  altCta: { alignItems: 'center', paddingVertical: 8 },
  altCtaText: { fontSize: 14, fontWeight: '600' },
  helperHint: {
    fontSize: 12,
    marginTop: -8,
    marginBottom: 12,
    lineHeight: 16,
    fontStyle: 'italic',
  },
  inlineError: {
    fontSize: 12,
    marginTop: -4,
    marginBottom: 10,
    fontWeight: '500',
  },
});
