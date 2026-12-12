import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';

import {
  useServicePayment,
  useSubmitServicePayment,
} from '@features/customer/hooks';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  ErrorState,
  LoadingSpinner,
  Screen,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { CustomerOrdersStackParamList } from '@navigation/types';

const paymentQr = require('../../../../assets/brand/payment-qr.png');

type Route = RouteProp<CustomerOrdersStackParamList, 'Payment'>;

const money = (value: string | number | null | undefined): string =>
  `৳ ${Number(value ?? 0).toFixed(2)}`;

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString();
};

export const PaymentScreen: React.FC = () => {
  const route = useRoute<Route>();
  const { theme } = useTheme();
  const { t } = useTranslation();

  const { requestId } = route.params;
  const payment = useServicePayment(requestId);
  const submit = useSubmitServicePayment();

  const info = payment.data;
  const latest = info?.latest_payment ?? null;

  const statusKey: Record<string, string> = {
    unpaid: 'statusUnpaid',
    pending: 'statusPending',
    paid: 'statusPaid',
    rejected: 'statusRejected',
    refunded: 'statusRefunded',
  };
  const statusLabel = t(
    `payment.${statusKey[info?.payment_status ?? 'unpaid'] ?? 'statusUnpaid'}`,
  );
  const statusColor =
    info?.payment_status === 'paid'
      ? theme.colors.success
      : info?.payment_status === 'rejected'
        ? theme.colors.danger
        : info?.payment_status === 'pending'
          ? theme.colors.warning
          : theme.colors.textMuted;

  const submitPayment = () => {
    submit.mutate(
      { requestId, payload: { method: 'qr' } },
      {
        onSuccess: () => {
          Toast.show({
            type: 'success',
            text1: t('payment.recordedTitle'),
            text2: t('payment.recordedMessage'),
          });
        },
        onError: error => {
          Toast.show({
            type: 'error',
            text1: t('payment.failed'),
            text2: getApiErrorMessage(error),
          });
        },
      },
    );
  };

  if (payment.isLoading && !info) {
    return (
      <Screen>
        <LoadingSpinner />
      </Screen>
    );
  }

  if (payment.isError && !info) {
    return (
      <Screen>
        <ErrorState
          message={getApiErrorMessage(payment.error)}
          onRetry={() => payment.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { padding: theme.spacing.lg, gap: theme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Summary */}
        <Card style={styles.summary}>
          <Text style={[styles.packageName, { color: theme.colors.textMuted }]}>
            {info?.package_name ?? t('payment.package')}
          </Text>
          <Text style={[styles.amount, { color: theme.colors.text }]}>
            {money(info?.amount ?? 0)}
          </Text>
          <View
            style={[styles.statusPill, { backgroundColor: `${statusColor}18` }]}
          >
            <Text style={[styles.statusText, { color: statusColor }]}>
              {statusLabel}
            </Text>
          </View>
        </Card>

        {/* Paid */}
        {info?.payment_status === 'paid' ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              {t('payment.recordedTitle')}
            </Text>
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              {t('payment.recordedMessage')}
            </Text>
            <View
              style={[styles.divider, { backgroundColor: theme.colors.border }]}
            />
            <DetailRow label={t('payment.amount')} value={money(info.paid_amount)} />
            <DetailRow
              label={t('payment.method')}
              value={t('payment.qr')}
            />
            {latest ? (
              <>
                <DetailRow
                  label={t('payment.reference')}
                  value={latest.transaction_id}
                />
                <DetailRow
                  label={t('payment.recordedOn')}
                  value={formatDateTime(latest.paid_at ?? info.paid_at)}
                />
              </>
            ) : null}
          </Card>
        ) : null}

        {/* Legacy pending (old submissions) */}
        {info?.latest_payment?.status === 'pending' ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              {t('payment.pendingTitle')}
            </Text>
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              {t('payment.pendingMessage')}
            </Text>
          </Card>
        ) : null}

        {/* Rejected legacy submission */}
        {info?.latest_payment?.status === 'rejected' ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: theme.colors.danger }]}>
              {t('payment.rejectedTitle')}
            </Text>
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              {info.latest_payment.rejection_reason ||
                t('payment.rejectedMessage')}
            </Text>
          </Card>
        ) : null}

        {/* QR payment */}
        {info?.can_pay ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              {t('payment.payWithQr')}
            </Text>
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              {t('payment.qrOnlyNote')}
            </Text>
            <View
              style={[
                styles.qrTile,
                {
                  borderColor: theme.colors.border,
                  borderRadius: theme.radius.md,
                },
              ]}
            >
              <Image
                source={paymentQr}
                style={styles.qr}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            </View>
            <Text style={[styles.amountHint, { color: theme.colors.text }]}>
              {t('payment.payAmount', { amount: money(info.amount) })}
            </Text>
            <Button
              title={
                submit.isPending ? t('payment.recording') : t('payment.iHavePaid')
              }
              onPress={submitPayment}
              loading={submit.isPending}
              fullWidth
            />
          </Card>
        ) : null}

        {/* Not payable yet */}
        {!info?.can_pay &&
        info?.payment_status === 'unpaid' &&
        info?.latest_payment?.status !== 'pending' ? (
          <Card>
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              {t('payment.availableAfterAssign')}
            </Text>
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
};

const DetailRow: React.FC<{ label: string; value: string }> = ({
  label,
  value,
}) => {
  const { theme } = useTheme();
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.detailLabel, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <Text style={[styles.detailValue, { color: theme.colors.text }]}>
        {value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 140 },
  summary: { alignItems: 'center', paddingVertical: 22 },
  packageName: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    textAlign: 'center',
  },
  amount: { fontSize: 34, fontWeight: '800', letterSpacing: -0.6 },
  statusPill: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusText: { fontSize: 12, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  body: { fontSize: 13, lineHeight: 19 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    gap: 12,
  },
  detailLabel: { fontSize: 12 },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  qrTile: {
    marginTop: 14,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  qr: { width: 240, height: 240 },
  amountHint: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    marginVertical: 12,
  },
});
