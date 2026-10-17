import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { authApi } from '@api';
import { useTheme } from '@shared/theme';
import { logger } from '@shared/lib';

import { TermsViewModal } from './TermsViewModal';

/**
 * Registration-time Terms & Conditions gate.
 *
 * Product decision (Aug 2026): Every mobile registration flow — both
 * Service Provider and Service Seeker — must show the current T&C body
 * next to an "I agree" checkbox before the user can submit. The parent
 * form should keep its Submit button disabled while `agreed === false`.
 *
 * Behaviour:
 *   1. On mount, fetch the current T&C text for this kind from the
 *      public endpoint (`GET /api/terms/{kind}`).
 *   2. Show a short teaser + a "View full terms" link that opens the
 *      full text in a scrollable modal.
 *   3. Provide a big touch target checkbox with the agreement label.
 *   4. Parent listens to `onAgreedChange` to gate its Submit button.
 *
 * We intentionally do NOT block the whole form while the T&C is
 * loading — the checkbox is simply disabled until the text arrives, so
 * users on slow networks still see the rest of the form filling in.
 */

export interface TermsAgreementSectionProps {
  /** Which audience's T&C to fetch + show. */
  kind: 'service_provider' | 'service_seeker';
  /** Called with the current agreement state. */
  onAgreedChange: (agreed: boolean) => void;
  /** Current agreement value, controlled from parent. */
  agreed: boolean;
}

export const TermsAgreementSection: React.FC<TermsAgreementSectionProps> = ({
  kind,
  onAgreedChange,
  agreed,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    authApi
      .getPublicTerms(kind)
      .then(res => {
        if (cancelled) return;
        setText(res.text ?? '');
      })
      .catch(err => {
        if (cancelled) return;
        logger.warn('public_terms_fetch_failed', { kind });
        setError(t('terms.fetchFailed'));
        // Don't null-out text — leave whatever we had (probably null),
        // parent gates the checkbox on `!text || loading || !!error`.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, t]);

  const disabled = loading || !!error || !text;

  const toggle = () => {
    if (disabled) return;
    onAgreedChange(!agreed);
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surfaceMuted,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
        },
      ]}
    >
      <Text style={[styles.title, { color: theme.colors.text }]}>
        {t('terms.registerTitle')}
      </Text>

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text
            style={[styles.loadingText, { color: theme.colors.textMuted }]}
          >
            {t('terms.loading')}
          </Text>
        </View>
      ) : error ? (
        <Text style={[styles.errorText, { color: theme.colors.danger }]}>
          {error}
        </Text>
      ) : (
        <>
          <Text
            numberOfLines={4}
            style={[styles.teaser, { color: theme.colors.textMuted }]}
          >
            {text}
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => setModalOpen(true)}
            hitSlop={8}
            style={({ pressed }) => [pressed && { opacity: 0.7 }]}
          >
            <Text style={[styles.link, { color: theme.colors.primary }]}>
              {t('terms.viewFull')}
            </Text>
          </Pressable>
        </>
      )}

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed, disabled }}
        onPress={toggle}
        disabled={disabled}
        hitSlop={8}
        style={({ pressed }) => [
          styles.checkboxRow,
          pressed && !disabled && { opacity: 0.7 },
          disabled && { opacity: 0.5 },
        ]}
      >
        <View
          style={[
            styles.checkbox,
            {
              borderColor: agreed
                ? theme.colors.primary
                : theme.colors.border,
              backgroundColor: agreed
                ? theme.colors.primary
                : 'transparent',
            },
          ]}
        >
          {agreed ? <Text style={styles.checkmark}>✓</Text> : null}
        </View>
        <Text style={[styles.checkboxLabel, { color: theme.colors.text }]}>
          {t('terms.agreeLabel')}
        </Text>
      </Pressable>

      <TermsViewModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        text={text ?? ''}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 14,
    borderWidth: 1,
    gap: 8,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loadingText: { fontSize: 12 },
  errorText: { fontSize: 12 },
  teaser: { fontSize: 12, lineHeight: 18 },
  link: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 16,
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
});
