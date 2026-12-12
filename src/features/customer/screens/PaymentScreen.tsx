import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Toast from 'react-native-toast-message';
import { launchImageLibrary } from 'react-native-image-picker';
import type { Asset } from 'react-native-image-picker';

import type { PaymentMethod } from '@features/customer/api';
import {
  useServicePayment,
  useSubmitServicePayment,
} from '@features/customer/hooks';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  ErrorState,
  Input,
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

  const [method, setMethod] = useState<PaymentMethod>('bkash');
  const [transactionId, setTransactionId] = useState('');
  const [senderNumber, setSenderNumber] = useState('');
  const [note, setNote] = useState('');
  const [screenshot, setScreenshot] = useState<Asset | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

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

  const pickScreenshot = async () => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      quality: 0.7,
      selectionLimit: 1,
    });
    if (result.didCancel) return;
    const asset = result.assets?.[0];
    if (asset) setScreenshot(asset);
  };

  const submitPayment = () => {
    if (!transactionId.trim()) {
      setFormError(t('payment.requiredTrx'));
      return;
    }
    setFormError(null);

    const form = new FormData();
    form.append('method', method);
    form.append('transaction_id', transactionId.trim());
    if (senderNumber.trim()) form.append('sender_number', senderNumber.trim());
    if (note.trim()) form.append('note', note.trim());
    if (screenshot?.uri) {
      form.append('screenshot', {
        uri: screenshot.uri,
        type: screenshot.type ?? 'image/jpeg',
        name: screenshot.fileName ?? 'payment.jpg',
      } as unknown as Blob);
    }

    submit.mutate(
      { requestId, payload: form },
      {
        onSuccess: () => {
          Toast.show({
            type: 'success',
            text1: t('payment.successTitle'),
            text2: t('payment.successMessage'),
          });
          setTransactionId('');
          setSenderNumber('');
          setNote('');
          setScreenshot(null);
        },
        onError: error => {
          setFormError(getApiErrorMessage(error, t('payment.failed')));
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

  const latestStatus = latest?.status;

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
            style={[
              styles.statusPill,
              { backgroundColor: `${statusColor}18` },
            ]}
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
              {t('payment.paidTitle')}
            </Text>
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              {t('payment.paidMessage')}
            </Text>
            <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
            <DetailRow
              label={t('payment.amount')}
              value={money(info.paid_amount)}
            />
            {latest ? (
              <>
                <DetailRow
                  label={t('payment.method')}
                  value={t(`payment.${latest.method}`)}
                />
                <DetailRow
                  label={t('payment.transactionId')}
                  value={latest.transaction_id}
                />
                <DetailRow
                  label={t('payment.verifiedOn')}
                  value={formatDateTime(latest.verified_at ?? info.paid_at)}
                />
              </>
            ) : null}
          </Card>
        ) : null}

        {/* Pending */}
        {latestStatus === 'pending' ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              {t('payment.pendingTitle')}
            </Text>
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              {t('payment.pendingMessage')}
            </Text>
            <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
            <DetailRow
              label={t('payment.amount')}
              value={money(latest?.amount)}
            />
            <DetailRow
              label={t('payment.method')}
              value={latest ? t(`payment.${latest.method}`) : '—'}
            />
            <DetailRow
              label={t('payment.transactionId')}
              value={latest?.transaction_id ?? '—'}
            />
            <DetailRow
              label={t('payment.submittedOn')}
              value={formatDateTime(latest?.paid_at)}
            />
          </Card>
        ) : null}

        {/* Rejected */}
        {latestStatus === 'rejected' ? (
          <Card>
            <Text style={[styles.sectionTitle, { color: theme.colors.danger }]}>
              {t('payment.rejectedTitle')}
            </Text>
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              {latest?.rejection_reason || t('payment.rejectedMessage')}
            </Text>
          </Card>
        ) : null}

        {/* Pay form */}
        {info?.can_pay ? (
          <>
            <Card>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                {t('payment.scanToPay')}
              </Text>
              <Text style={[styles.body, { color: theme.colors.textMuted }]}>
                {t('payment.instructions')}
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
            </Card>

            <Card>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                {t('payment.paymentDetails')}
              </Text>

              <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>
                {t('payment.method')}
              </Text>
              <View style={styles.methodRow}>
                {(['bkash', 'nagad', 'bank'] as PaymentMethod[]).map(key => {
                  const active = method === key;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="button"
                      onPress={() => setMethod(key)}
                      style={[
                        styles.methodChip,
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
                      <Text
                        style={[
                          styles.methodText,
                          {
                            color: active
                              ? theme.colors.primary
                              : theme.colors.text,
                          },
                        ]}
                      >
                        {t(`payment.${key}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Input
                label={t('payment.transactionId')}
                value={transactionId}
                onChangeText={setTransactionId}
                autoCapitalize="characters"
              />
              <Input
                label={t('payment.senderNumber')}
                value={senderNumber}
                onChangeText={setSenderNumber}
                keyboardType="phone-pad"
              />
              <Input
                label={t('payment.note')}
                value={note}
                onChangeText={setNote}
                multiline
              />

              <View style={styles.screenshotRow}>
                <Button
                  title={
                    screenshot
                      ? t('payment.changeScreenshot')
                      : t('payment.attachScreenshot')
                  }
                  variant="outline"
                  size="sm"
                  onPress={pickScreenshot}
                />
                {screenshot ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setScreenshot(null)}
                  >
                    <Text style={[styles.remove, { color: theme.colors.danger }]}>
                      {t('payment.removeScreenshot')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {formError ? (
                <Text style={[styles.error, { color: theme.colors.danger }]}>
                  {formError}
                </Text>
              ) : null}

              <Button
                title={
                  submit.isPending ? t('payment.submitting') : t('payment.submit')
                }
                onPress={submitPayment}
                loading={submit.isPending}
                fullWidth
              />
            </Card>
          </>
        ) : null}

        {/* Not payable yet */}
        {!info?.can_pay &&
        info?.payment_status === 'unpaid' &&
        latestStatus !== 'pending' ? (
          <Card>
            <Text style={[styles.body, { color: theme.colors.textMuted }]}>
              {t('payment.notAvailable')}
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
  packageName: { fontSize: 12, fontWeight: '600', marginBottom: 6, textAlign: 'center' },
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
  detailValue: { fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  qrTile: {
    marginTop: 14,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  qr: { width: 240, height: 240 },
  fieldLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 1.2, marginTop: 8 },
  methodRow: { flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 12 },
  methodChip: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
  },
  methodText: { fontSize: 13, fontWeight: '600' },
  screenshotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
    marginBottom: 10,
  },
  remove: { fontSize: 12, fontWeight: '600' },
  error: { fontSize: 12, marginBottom: 8 },
});
