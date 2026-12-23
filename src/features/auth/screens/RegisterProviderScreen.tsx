import React, { useCallback, useMemo, useRef, useState } from 'react';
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

import { authApi } from '@api';
import {
  findPayoutProblem,
  isPayoutFilled,
  payoutPayload,
  type PayoutDetails,
} from '@features/payout';
import { getApiErrorMessage, normalizeApiError } from '@shared/api';
import { Button, Card, Screen } from '@shared/components';
import { createRateLimiter, isValidEmail, logger } from '@shared/lib';
import { useTheme } from '@shared/theme';

import type { AuthStackParamList } from '../../../navigation/types';
import { RegistrationStepper } from '../components/RegistrationStepper';
import { TermsAgreementSection } from '../components/TermsAgreementSection';

import { BasicInfoStep } from './register/BasicInfoStep';
import { ContactStep } from './register/ContactStep';
import { DocumentsStep } from './register/DocumentsStep';
import { PaymentStep } from './register/PaymentStep';
import { ReviewStep } from './register/ReviewStep';
import {
  REQUIRED_DOCUMENT_SLOTS,
  emptyRegistrationForm,
  type RegistrationFormState,
} from './register/types';

/**
 * Multi-step provider registration wizard.
 *
 * Structure:
 *   Header       — Title + subtitle
 *   Stepper      — 1) Basic → 2) Contact → 3) Documents → 4) Payment → 5) Review
 *   Body (Card)  — The current step's inputs
 *   Footer       — Back / Next (or Submit on the final step)
 *
 * The full form state lives in this component so the user can navigate
 * back and forth without losing anything. Each step receives `form` +
 * `onChange` + optional `fieldErrors` and only cares about its own slice.
 *
 * On the final step, the user hits "Submit for verification" which:
 *   1. runs a final full-form validation
 *   2. POSTs everything as multipart form-data to `/api/provider/register`
 *   3. on success, replaces this screen with `PendingVerification`
 *   4. on validation error, jumps back to the offending step
 */

type Props = NativeStackScreenProps<AuthStackParamList, 'RegisterProvider'>;

const registerRateLimiter = createRateLimiter({
  maxAttempts: 5,
  windowMs: 60_000,
  cooldownMs: 60_000,
});

// International phone validation — the phone field is a country-code
// dropdown + number input (PhoneInputField), so any +<code><digits>
// combination of 8–15 digits is accepted. Spaces/dashes tolerated.
function isValidPhone(value: string): boolean {
  return /^\+?\d{8,15}$/.test(value.replace(/[\s-]/g, ''));
}

type StepKey = 'basic' | 'contact' | 'documents' | 'payment' | 'review';

// Which fields belong to which step — used when the server returns
// validation errors so we can jump the user back to the offending step.
//
// Documents (`nid`, `trade_license`, `certificate`) and `selfie` are
// deliberately NOT mapped here: they're optional on the client, and
// mapping them would cause the "back to step 3" bounce whenever the
// backend (temporarily) still enforces them as required.
const STEP_FOR_FIELD: Record<string, number> = {
  provider_type: 0,
  name: 0,
  email: 0,
  phone: 0,
  password: 0,
  password_confirmation: 0,
  gender: 0,
  blood_group: 0,
  date_of_birth: 0,
  registration_types: 0,
  division_id: 1,
  district_id: 1,
  upazila_id: 1,
  address_line_1: 1,
  address_line_2: 1,
  city: 1,
  emergency_contact_name: 1,
  emergency_contact_relationship: 1,
  emergency_contact_number: 1,
};

// Fields the client considers optional even if the backend still
// enforces them. Errors for these fields are silently dropped so the
// user can proceed even when the backend hasn't been updated yet.
const OPTIONAL_ON_CLIENT = new Set<string>([
  'nid',
  'nid_front',
  'nid_back',
  'trade_license',
  'certificate',
  'selfie',
  'documents',
  'documents.nid',
  'documents.nid_front',
  'documents.nid_back',
  'documents.trade_license',
  'documents.certificate',
]);

const PAYMENT_STEP = 3;

export const RegisterProviderScreen: React.FC<Props> = ({ navigation }) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const scrollRef = useRef<ScrollView>(null);

  const [form, setForm] = useState<RegistrationFormState>(
    emptyRegistrationForm,
  );
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // Product requirement (Aug 2026): the Service Provider must tick an
  // "I agree" checkbox after reviewing the Terms & Conditions on the
  // final step before Submit is enabled. Handled by TermsAgreementSection.
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const stepDefs: { key: StepKey; label: string; title: string }[] = useMemo(
    () => [
      {
        key: 'basic',
        label: t('register.steps.basic'),
        title: t('register.basic.title'),
      },
      {
        key: 'contact',
        label: t('register.steps.contact'),
        title: t('register.contact.title'),
      },
      {
        key: 'documents',
        label: t('register.steps.documents'),
        title: t('register.documents.title'),
      },
      {
        key: 'payment',
        label: t('register.steps.payment'),
        title: t('payout.title'),
      },
      {
        key: 'review',
        label: t('register.steps.review'),
        title: t('register.review.title'),
      },
    ],
    [t],
  );

  const isFirst = currentStep === 0;
  const isLast = currentStep === stepDefs.length - 1;

  const updateField = useCallback(
    <K extends keyof RegistrationFormState>(
      key: K,
      value: RegistrationFormState[K],
    ) => {
      setForm(prev => ({ ...prev, [key]: value }));
      // Clearing the banner as soon as the user starts fixing the input
      // keeps the UI honest — the error message shouldn't linger after
      // the underlying data has changed.
      setError(null);
    },
    [],
  );

  const goToStep = useCallback((index: number) => {
    setCurrentStep(index);
    setError(null);
    // Scroll the form back to the top so the user starts each step from a
    // consistent position rather than mid-way through the previous step.
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  /* ---------- per-step validation ---------- */

  const validateStep = useCallback(
    (index: number): string | null => {
      if (index === 0) {
        if (
          !form.name.trim() ||
          !form.email.trim() ||
          !form.phone.trim() ||
          !form.password ||
          !form.passwordConfirmation
        ) {
          return t('register.errorRequired');
        }
        if (!isValidEmail(form.email.trim())) {
          return t('register.errorInvalidEmail');
        }
        if (!isValidPhone(form.phone.trim())) {
          return t('register.errorInvalidPhone');
        }
        if (form.password.length < 8) {
          return t('register.errorShortPassword');
        }
        if (form.password !== form.passwordConfirmation) {
          return t('register.errorMismatch');
        }
        // Service-capability is required. At least one selection must
        // be made — the admin panel routes requests off this array, so
        // an empty list makes the account un-routable. Left as the
        // LAST check in the step so simpler validation errors (missing
        // name, bad password) still take precedence in the banner.
        if (form.registrationTypes.length === 0) {
          return t('register.errorRegistrationTypeRequired');
        }
        return null;
      }

      if (index === 1) {
        // Contact fields are all optional in the mobile flow — admin can
        // fill in gaps from the web panel later. But if the user did
        // provide an emergency contact phone, validate its shape.
        if (
          form.emergencyPhone.trim() &&
          !isValidPhone(form.emergencyPhone.trim())
        ) {
          return t('register.errorInvalidPhone');
        }
        return null;
      }

      if (index === 2) {
        // Documents + selfie are now OPTIONAL on the client. The backend
        // treats them as `nullable` too — an admin will chase the
        // provider for the missing verification artefacts asynchronously
        // during the review stage instead of blocking sign-up here.
        return null;
      }

      if (index === PAYMENT_STEP) {
        // Optional, but whatever was started has to be complete.
        const problem = findPayoutProblem(form.payoutAccounts);
        return problem
          ? `${t(`payout.${problem.method}`)}: ${t(problem.error)}`
          : null;
      }

      return null;
    },
    [form, t],
  );

  const handleNext = useCallback(() => {
    const validationError = validateStep(currentStep);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    goToStep(currentStep + 1);
  }, [currentStep, goToStep, validateStep]);

  const handleBack = useCallback(() => {
    if (isFirst) {
      navigation.goBack();
      return;
    }
    goToStep(currentStep - 1);
  }, [currentStep, goToStep, isFirst, navigation]);

  const buildFormData = useCallback((): FormData => {
    const data = new FormData();
    data.append('provider_type', form.providerType);
    data.append('name', form.name.trim());
    data.append('email', form.email.trim().toLowerCase());
    data.append('phone', form.phone.trim());
    data.append('password', form.password);
    data.append('password_confirmation', form.passwordConfirmation);
    if (form.providerType !== 'partner') {
      if (form.gender) data.append('gender', form.gender);
      if (form.bloodGroup) data.append('blood_group', form.bloodGroup);
      if (form.dateOfBirth) data.append('date_of_birth', form.dateOfBirth);
    }
    // `registration_types` is required by the backend validator; step
    // 1 validation already blocks the user from reaching submit without
    // at least one selection. Each value goes on the wire as a repeated
    // `registration_types[]` multipart entry — this is how Laravel
    // expects `array` rules to arrive over HTTP multipart forms.
    for (const type of form.registrationTypes) {
      data.append('registration_types[]', type);
    }

    if (form.divisionId) data.append('division_id', String(form.divisionId));
    if (form.districtId) data.append('district_id', String(form.districtId));
    if (form.upazilaId) data.append('upazila_id', String(form.upazilaId));
    for (const areaId of form.serviceAreaIds) {
      data.append('service_area_ids[]', String(areaId));
    }
    if (form.addressLine1.trim())
      data.append('address_line_1', form.addressLine1.trim());
    if (form.addressLine2.trim())
      data.append('address_line_2', form.addressLine2.trim());
    if (form.city.trim()) data.append('city', form.city.trim());
    if (form.emergencyName.trim())
      data.append('emergency_contact_name', form.emergencyName.trim());
    if (form.emergencyRelationship.trim())
      data.append(
        'emergency_contact_relationship',
        form.emergencyRelationship.trim(),
      );
    if (form.emergencyPhone.trim())
      data.append('emergency_contact_number', form.emergencyPhone.trim());

    REQUIRED_DOCUMENT_SLOTS.forEach(slot => {
      const file = form.documents[slot];
      if (file) {
        // React Native FormData accepts an object with { uri, name, type }
        // as the third argument — this is the standard RN idiom.
        data.append(`documents[${slot}]`, {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          uri: file.uri,
          name: file.name,
          type: file.type,
        } as unknown as Blob);
      }
    });

    // Selfie — top-level `selfie` multipart field (image only). Backend
    // stores it alongside the verification documents so admins can
    // visually match the applicant to their NID during approval.
    if (form.selfie) {
      data.append('selfie', {
        uri: form.selfie.uri,
        name: form.selfie.name,
        type: form.selfie.type,
      } as unknown as Blob);
    }

    const payouts = payoutPayload(form.payoutAccounts);
    for (const [method, details] of Object.entries(payouts)) {
      for (const [key, value] of Object.entries(details as PayoutDetails)) {
        if (value) data.append(`payout_accounts[${method}][${key}]`, value);
      }
    }
    if (isPayoutFilled(form.payoutAccounts[form.payoutMethod])) {
      data.append('default_payout_method', form.payoutMethod);
    }

    return data;
  }, [form]);

  const handleSubmit = useCallback(async () => {
    // Re-validate every step, not just the current one, so a user who
    // jumped to Review via the "Edit" links can't submit a broken form.
    for (let i = 0; i < stepDefs.length - 1; i++) {
      const stepError = validateStep(i);
      if (stepError) {
        setError(stepError);
        goToStep(i);
        return;
      }
    }

    const limitState = registerRateLimiter.tryConsume();
    if (limitState.isBlocked) {
      const seconds = Math.ceil(limitState.cooldownRemainingMs / 1000);
      setError(t('login.tooManyAttempts', { seconds }));
      return;
    }

    setLoading(true);
    setError(null);
    setFieldErrors({});

    try {
      const formData = buildFormData();
      await authApi.registerProvider(formData);

      registerRateLimiter.reset();
      navigation.replace('PendingVerification', {
        source: 'register',
        email: form.email.trim().toLowerCase(),
      });
    } catch (registerError: unknown) {
      logger.warn('provider_register_failed', { email: form.email });
      const normalized = normalizeApiError(registerError);

      // Surface any field-level errors returned by the backend, and jump
      // the user to whichever step contains the first offending field
      // so they can fix it without hunting. Fields the client considers
      // optional (documents, selfie) are excluded from both — the user
      // will just see the top-level error banner and won't be bounced
      // back to a step they already passed through.
      let jumpTo: number | null = null;
      let sawOnlyOptionalErrors = false;
      if (normalized.fieldErrors) {
        const nextFieldErrors: Record<string, string> = {};
        let anyRealErrors = false;
        let anyOptionalErrors = false;
        for (const [field, messages] of Object.entries(
          normalized.fieldErrors,
        )) {
          const first = messages?.[0];
          if (!first) continue;

          if (OPTIONAL_ON_CLIENT.has(field)) {
            anyOptionalErrors = true;
            continue;
          }

          anyRealErrors = true;
          nextFieldErrors[field] = first;
          const stepIdx = field.includes('payout')
            ? PAYMENT_STEP
            : STEP_FOR_FIELD[field];
          if (jumpTo === null && typeof stepIdx === 'number') {
            jumpTo = stepIdx;
          }
        }
        setFieldErrors(nextFieldErrors);
        sawOnlyOptionalErrors = anyOptionalErrors && !anyRealErrors;
      }

      // If the only thing the backend complained about was an
      // optional-on-client field (typically because the backend still
      // has `required` set on documents/selfie), show a clearer message
      // rather than "The given data was invalid".
      const bannerMessage = sawOnlyOptionalErrors
        ? t('register.errorGeneric')
        : getApiErrorMessage(registerError, t('register.errorGeneric'));
      setError(bannerMessage);

      if (jumpTo !== null) {
        goToStep(jumpTo);
      }
    } finally {
      setLoading(false);
    }
  }, [
    buildFormData,
    form.email,
    goToStep,
    navigation,
    stepDefs.length,
    t,
    validateStep,
  ]);

  // Safe fallback: TypeScript's `noUncheckedIndexedAccess` treats
  // `stepDefs[currentStep]` as potentially undefined, but by construction
  // `currentStep` is always in-range (updated only via `goToStep` /
  // `handleNext` / `handleBack`, all clamped). The `?? stepDefs[0]` keeps
  // the compiler quiet without changing runtime behaviour.
  const activeStep = stepDefs[currentStep] ?? stepDefs[0]!;
  const backLabel = isFirst ? t('register.backToLogin') : t('register.back');
  const primaryLabel = isLast ? t('register.submit') : t('register.next');
  const primaryAction = isLast ? handleSubmit : handleNext;

  const renderStepBody = () => {
    switch (activeStep.key) {
      case 'basic':
        return (
          <BasicInfoStep
            form={form}
            fieldErrors={fieldErrors}
            onChange={updateField}
          />
        );
      case 'contact':
        return (
          <ContactStep
            form={form}
            fieldErrors={fieldErrors}
            onChange={updateField}
          />
        );
      case 'documents':
        return <DocumentsStep form={form} onChange={updateField} />;
      case 'payment':
        return <PaymentStep form={form} onChange={updateField} />;
      case 'review':
        return (
          <>
            <ReviewStep form={form} onEditStep={goToStep} />
            {/* T&C agreement — Submit stays disabled until this is ticked. */}
            <View style={{ height: 12 }} />
            <TermsAgreementSection
              kind="service_provider"
              agreed={agreedToTerms}
              onAgreedChange={setAgreedToTerms}
            />
          </>
        );
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
      >
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text
              style={[styles.title, { color: theme.colors.text }]}
              accessibilityRole="header"
            >
              {t('register.title')}
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
              {t('register.subtitle')}
            </Text>
          </View>

          <RegistrationStepper
            steps={stepDefs.map(({ key, label }) => ({ key, label }))}
            currentIndex={currentStep}
          />

          {/* Quick switch to Customer registration */}
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.replace('RegisterCustomer')}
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
              সেবা গ্রহণকারী (Customer) হিসেবে নিবন্ধন করতে চান?{' '}
              <Text style={{ fontWeight: '700', textDecorationLine: 'underline' }}>
                এখানে ট্যাপ করুন →
              </Text>
            </Text>
          </Pressable>

          <Card style={styles.card}>
            <Text style={[styles.stepTitle, { color: theme.colors.text }]}>
              {activeStep.title}
            </Text>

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

            {renderStepBody()}
          </Card>

          {/* Footer: Back + Primary. On the first step, Back doubles as
              "Back to sign in" since there's nothing above us. */}
          <View style={styles.footer}>
            <View style={styles.footerLeft}>
              <Button
                title={backLabel}
                variant="secondary"
                size="lg"
                onPress={handleBack}
                fullWidth={false}
                disabled={loading}
              />
            </View>
            <View style={styles.footerRight}>
              <Button
                title={primaryLabel}
                size="lg"
                onPress={primaryAction}
                loading={loading}
                // Gate Submit on T&C agreement on the final step only.
                // Earlier steps use their own field-level validation
                // inside handleNext.
                disabled={loading || (isLast && !agreedToTerms)}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  switchRoleBanner: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 10,
    marginBottom: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRoleText: {
    fontSize: 12,
    textAlign: 'center',
  },
  card: {
    padding: 18,
    marginTop: 6,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
    letterSpacing: 0.2,
  },
  errorBanner: {
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    gap: 12,
  },
  footerLeft: {
    // Compact — the primary button gets the rest of the width so it feels
    // like the "obvious" action.
    flexShrink: 0,
  },
  footerRight: {
    flex: 1,
  },
});
