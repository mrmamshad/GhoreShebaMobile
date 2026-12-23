import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  PAYOUT_METHODS,
  isPayoutFilled,
  payoutPayload,
} from '@features/payout';
import { useTheme } from '@shared/theme';

import { useServiceCategories } from '../../hooks/useServiceCategories';

import type { RegistrationFormState } from './types';

interface Props {
  form: RegistrationFormState;
  onEditStep: (stepIndex: number) => void;
}

/**
 * ISO `YYYY-MM-DD` -> `DD/MM/YYYY` for display. Returns empty string on
 * malformed input so the caller can substitute the "—" dash placeholder.
 */
function formatDob(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const [, y, mo, d] = m;
  return `${d}/${mo}/${y}`;
}

/**
 * Step 5 — read-only summary of everything the user has entered.
 * "Edit" buttons in each section jump back to the relevant step so the
 * user can fix mistakes without having to click Back three times.
 */
export const ReviewStep: React.FC<Props> = ({ form, onEditStep }) => {
  const { t } = useTranslation();
  const { labelFor } = useServiceCategories();
  const { theme } = useTheme();
  const dash = t('register.review.notProvided');

  const isPartner = form.providerType === 'partner';
  const providerTypeLabel = isPartner
    ? t('register.basic.providerTypePartner')
    : t('register.basic.providerTypeProvider');

  const genderLabel = form.gender
    ? t(
        `register.basic.gender${form.gender
          .charAt(0)
          .toUpperCase()}${form.gender.slice(1)}`,
      )
    : dash;

  // Resolve human labels for the selected registration types, so the
  // review step shows "Nursing, Caregiver" rather than the raw wire
  // values (`["nursing","caregiver"]`). Falls back to the dash
  // placeholder when nothing is selected — step 1 validation blocks
  // empty submits, but this keeps the render defensive.
  const registrationTypesLabel = (() => {
    if (form.registrationTypes.length === 0) return dash;
    return form.registrationTypes
      .map(value => {
        return labelFor(value);
      })
      .join(', ');
  })();

  const payouts = payoutPayload(form.payoutAccounts);
  const filledMethods = PAYOUT_METHODS.filter(key =>
    isPayoutFilled(payouts[key]),
  );

  return (
    <View>
      <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
        {t('register.review.helper')}
      </Text>

      {/* ---------- Basic ---------- */}
      <SectionHeader
        title={t('register.review.basicSection')}
        onEdit={() => onEditStep(0)}
        editLabel={t('register.review.edit')}
      />
      <SummaryRow
        label={t('register.basic.providerType')}
        value={providerTypeLabel}
      />
      <SummaryRow
        label={
          isPartner
            ? t('register.basic.partnerName')
            : t('register.basic.fullName')
        }
        value={form.name || dash}
      />
      <SummaryRow
        label={t('register.basic.email')}
        value={form.email || dash}
      />
      <SummaryRow
        label={t('register.basic.phone')}
        value={form.phone || dash}
      />
      {!isPartner ? (
        <>
          <SummaryRow label={t('register.basic.gender')} value={genderLabel} />
          <SummaryRow
            label={t('register.basic.dob')}
            value={formatDob(form.dateOfBirth) || dash}
          />
          <SummaryRow
            label={t('register.basic.bloodGroup')}
            value={form.bloodGroup || dash}
          />
        </>
      ) : null}
      <SummaryRow
        label={t('register.basic.registrationType')}
        value={registrationTypesLabel}
      />

      {/* ---------- Contact ---------- */}
      <SectionHeader
        title={t('register.review.contactSection')}
        onEdit={() => onEditStep(1)}
        editLabel={t('register.review.edit')}
      />
      <SummaryRow
        label={t('register.contact.locationArea')}
        value={
          [form.divisionName, form.districtName, form.upazilaName]
            .filter(Boolean)
            .join(', ') || dash
        }
      />
      <SummaryRow
        label={t('register.contact.addressLine1')}
        value={form.addressLine1 || dash}
      />
      <SummaryRow
        label={t('register.contact.addressLine2')}
        value={form.addressLine2 || dash}
      />
      <SummaryRow
        label={t('register.contact.city')}
        value={form.city || dash}
      />
      <SummaryRow
        label={
          isPartner
            ? t('register.contact.partnerContactName')
            : t('register.contact.emergencyName')
        }
        value={form.emergencyName || dash}
      />
      <SummaryRow
        label={
          isPartner
            ? t('register.contact.partnerContactRole')
            : t('register.contact.emergencyRelationship')
        }
        value={form.emergencyRelationship || dash}
      />
      <SummaryRow
        label={
          isPartner
            ? t('register.contact.partnerContactPhone')
            : t('register.contact.emergencyPhone')
        }
        value={form.emergencyPhone || dash}
      />

      {/* ---------- Documents ---------- */}
      <SectionHeader
        title={t('register.review.documentsSection')}
        onEdit={() => onEditStep(2)}
        editLabel={t('register.review.edit')}
      />
      <SummaryRow
        label={t('register.documents.nidFront')}
        value={form.documents.nid_front?.name ?? dash}
      />
      <SummaryRow
        label={t('register.documents.nidBack')}
        value={form.documents.nid_back?.name ?? dash}
      />
      <SummaryRow
        label={
          isPartner
            ? t('register.documents.tradeLicense')
            : t('register.documents.license')
        }
        value={form.documents.trade_license?.name ?? dash}
      />
      <SummaryRow
        label={t('register.documents.certificate')}
        value={form.documents.certificate?.name ?? dash}
      />

      {/* Selfie preview — surfaced right below the documents so the
          reviewer sees both together, mirroring the admin's flow. */}
      <View style={styles.selfieRow}>
        <Text style={[styles.rowLabel, { color: theme.colors.textMuted }]}>
          {t('register.selfie.label', { defaultValue: 'Selfie photo' })}
        </Text>
        {form.selfie?.uri ? (
          <Image
            source={{ uri: form.selfie.uri }}
            style={[styles.selfiePreview, { borderColor: theme.colors.border }]}
          />
        ) : (
          <Text style={[styles.rowValue, { color: theme.colors.text }]}>
            {dash}
          </Text>
        )}
      </View>

      {/* ---------- Payment ---------- */}
      <SectionHeader
        title={t('payout.title')}
        onEdit={() => onEditStep(3)}
        editLabel={t('register.review.edit')}
      />
      {filledMethods.length === 0 ? (
        <SummaryRow label={t('payout.method')} value={dash} />
      ) : (
        filledMethods.map(key => (
          <SummaryRow
            key={key}
            label={t(`payout.${key}`)}
            value={[payouts[key]?.bank_name, payouts[key]?.account_number]
              .filter(Boolean)
              .join(' · ')}
          />
        ))
      )}
    </View>
  );
};

interface SectionHeaderProps {
  title: string;
  onEdit: () => void;
  editLabel: string;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  onEdit,
  editLabel,
}) => {
  const { theme } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onEdit}
        hitSlop={8}
        style={styles.editBtn}
      >
        <Text style={[styles.editText, { color: theme.colors.primary }]}>
          {editLabel}
        </Text>
      </Pressable>
    </View>
  );
};

interface SummaryRowProps {
  label: string;
  value: string;
}

const SummaryRow: React.FC<SummaryRowProps> = ({ label, value }) => {
  const { theme } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: theme.colors.border }]}>
      <Text
        style={[styles.rowLabel, { color: theme.colors.textMuted }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Text
        style={[styles.rowValue, { color: theme.colors.text }]}
        numberOfLines={2}
        ellipsizeMode="middle"
      >
        {value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  helper: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  editBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  editText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  row: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
  },
  rowLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    paddingRight: 12,
  },
  rowValue: {
    flex: 1.4,
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'right',
  },
  selfieRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  selfiePreview: {
    width: 72,
    height: 72,
    borderRadius: 999,
    borderWidth: 1,
  },
});
