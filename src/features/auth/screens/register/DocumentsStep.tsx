import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@shared/theme';

import { DocumentPickerField } from '../../components/DocumentPickerField';
import { SelfieField } from '../../components/SelfieField';

import type { DocumentSlot, RegistrationFormState, PickedFile } from './types';

interface Props {
  form: RegistrationFormState;
  onChange: <K extends keyof RegistrationFormState>(
    key: K,
    value: RegistrationFormState[K],
  ) => void;
}

/**
 * Step 3 — three mandatory verification documents. The backend's
 * `hasAllRequiredVerificationDocuments()` gate expects all three of
 * NID, Trade License, and Certificate. Skipping any of them here would
 * mean the account can never be auto-verified from the web panel, so we
 * enforce this at the client level as well.
 */
export const DocumentsStep: React.FC<Props> = ({ form, onChange }) => {
  const { t } = useTranslation();
  const { theme } = useTheme();

  const setDocument = (slot: DocumentSlot, file: PickedFile | undefined) => {
    onChange('documents', { ...form.documents, [slot]: file });
  };

  return (
    <View>
      <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
        {t('register.documents.helper')}
      </Text>

      {/*
        The verification documents are still mandatory — the step-level
        validator in `RegisterProviderScreen` blocks Next until all five
        (NID front, NID back, trade licence, certificate, selfie) are
        provided. NID is split front/back, mirroring the customer flow.
      */}
      <DocumentPickerField
        label={t('register.documents.nidFront')}
        value={form.documents.nid_front}
        onChange={file => setDocument('nid_front', file)}
      />
      <DocumentPickerField
        label={t('register.documents.nidBack')}
        value={form.documents.nid_back}
        onChange={file => setDocument('nid_back', file)}
      />
      <DocumentPickerField
        label={
          form.providerType === 'partner'
            ? t('register.documents.tradeLicense')
            : t('register.documents.license')
        }
        value={form.documents.trade_license}
        onChange={file => setDocument('trade_license', file)}
      />
      <DocumentPickerField
        label={t('register.documents.certificate')}
        value={form.documents.certificate}
        onChange={file => setDocument('certificate', file)}
      />

      <SelfieField
        value={form.selfie}
        onChange={file => onChange('selfie', file)}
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
});
