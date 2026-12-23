import React, { useCallback, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';

import type {
  WalletTransaction,
  WithdrawalMethod,
  WithdrawalRequestItem,
} from '@features/provider/api';
import {
  flattenTransactions,
  useRequestWithdrawal,
  useWallet,
  useWalletTransactions,
  useWithdrawals,
} from '@features/provider/hooks';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingSpinner,
  Screen,
} from '@shared/components';
import { useTheme } from '@shared/theme';

const MIN_WITHDRAWAL = 100;

const money = (value: string | number | null | undefined): string =>
  `৳ ${Number(value ?? 0).toFixed(2)}`;

const formatDate = (iso?: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const categoryKey: Record<string, string> = {
  earning: 'categoryEarning',
  commission: 'categoryCommission',
  withdrawal_hold: 'categoryWithdrawalHold',
  withdrawal_paid: 'categoryWithdrawalPaid',
  withdrawal_rejected: 'categoryWithdrawalRejected',
  adjustment: 'categoryAdjustment',
};

const statusKey: Record<string, string> = {
  pending: 'statusPending',
  approved: 'statusApproved',
  paid: 'statusPaid',
  rejected: 'statusRejected',
};

const isCredit = (tx: WalletTransaction): boolean =>
  tx.category === 'earning' ||
  tx.category === 'commission' ||
  tx.category === 'withdrawal_rejected' ||
  tx.type === 'credit' ||
  tx.type === 'release';

export const ProviderWalletScreen: React.FC = () => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const wallet = useWallet();
  const transactions = useWalletTransactions();
  const withdrawals = useWithdrawals();
  const requestWithdrawal = useRequestWithdrawal();

  const [refreshing, setRefreshing] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<WithdrawalMethod>('bkash');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const summary = wallet.data;
  const txItems = useMemo(
    () => flattenTransactions(transactions.data?.pages),
    [transactions.data],
  );
  const withdrawalItems = useMemo(
    () => withdrawals.data?.pages.flatMap(page => page.items) ?? [],
    [withdrawals.data],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        wallet.refetch(),
        transactions.refetch(),
        withdrawals.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [wallet, transactions, withdrawals]);

  const openWithdraw = () => {
    setFormError(null);
    setAmount('');
    setMethod('bkash');
    setAccountNumber('');
    setAccountName('');
    setWithdrawOpen(true);
  };

  const submitWithdrawal = () => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setFormError(t('providerWallet.invalidAmount'));
      return;
    }
    if (value < MIN_WITHDRAWAL) {
      setFormError(t('providerWallet.minAmount'));
      return;
    }
    if (value > Number(summary?.balance ?? 0)) {
      setFormError(t('providerWallet.insufficient'));
      return;
    }
    if (!accountNumber.trim()) {
      setFormError(t('providerWallet.accountRequired'));
      return;
    }

    setFormError(null);
    requestWithdrawal.mutate(
      {
        amount: value,
        method,
        account_number: accountNumber.trim(),
        account_name: accountName.trim() || undefined,
      },
      {
        onSuccess: () => {
          setWithdrawOpen(false);
          Toast.show({
            type: 'success',
            text1: t('providerWallet.requested'),
            text2: t('providerWallet.requestedMessage'),
          });
        },
        onError: error => {
          setFormError(getApiErrorMessage(error));
        },
      },
    );
  };

  if (wallet.isLoading && !summary) {
    return (
      <Screen>
        <LoadingSpinner />
      </Screen>
    );
  }

  if (wallet.isError && !summary) {
    return (
      <Screen>
        <ErrorState
          message={getApiErrorMessage(wallet.error)}
          onRetry={() => wallet.refetch()}
        />
      </Screen>
    );
  }

  const balance = Number(summary?.balance ?? 0);
  const held = Number(summary?.held_balance ?? 0);
  const canWithdraw = balance >= MIN_WITHDRAWAL;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { padding: theme.spacing.lg, gap: theme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Balance card */}
        <Card style={styles.balanceCard}>
          <Text
            style={[styles.balanceLabel, { color: theme.colors.textMuted }]}
          >
            {t('providerWallet.balance')}
          </Text>
          <Text style={[styles.balanceValue, { color: theme.colors.text }]}>
            {money(balance)}
          </Text>

          <View style={styles.metaRow}>
            <View style={styles.metaCol}>
              <Text
                style={[styles.metaLabel, { color: theme.colors.textMuted }]}
              >
                {t('providerWallet.pending')}
              </Text>
              <Text style={[styles.metaValue, { color: theme.colors.text }]}>
                {money(held)}
              </Text>
            </View>
            <View style={styles.metaCol}>
              <Text
                style={[styles.metaLabel, { color: theme.colors.textMuted }]}
              >
                {t('providerWallet.totalEarned')}
              </Text>
              <Text style={[styles.metaValue, { color: theme.colors.text }]}>
                {money(summary?.total_earned ?? 0)}
              </Text>
            </View>
            <View style={styles.metaCol}>
              <Text
                style={[styles.metaLabel, { color: theme.colors.textMuted }]}
              >
                {t('providerWallet.commission')}
              </Text>
              <Text style={[styles.metaValue, { color: theme.colors.primary }]}>
                {Number(summary?.commission_rate ?? 0).toFixed(0)}%
              </Text>
            </View>
          </View>

          <Button
            title={t('providerWallet.withdraw')}
            onPress={openWithdraw}
            disabled={!canWithdraw}
            fullWidth
          />
          {!canWithdraw ? (
            <Text style={[styles.hint, { color: theme.colors.textMuted }]}>
              {t('providerWallet.minAmount')}
            </Text>
          ) : null}
        </Card>

        {/* Withdrawal requests */}
        {withdrawalItems.length > 0 ? (
          <View>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              {t('providerWallet.withdrawals').toUpperCase()}
            </Text>
            <Card>
              {withdrawalItems.slice(0, 5).map((item, index) => (
                <WithdrawalRow
                  key={item.id}
                  item={item}
                  last={index === Math.min(withdrawalItems.length, 5) - 1}
                />
              ))}
            </Card>
          </View>
        ) : null}

        {/* Ledger */}
        <View>
          <Text
            style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
          >
            {t('providerWallet.history').toUpperCase()}
          </Text>
          <Card>
            {txItems.length === 0 ? (
              <EmptyState
                title={t('providerWallet.noTransactions')}
                message={t('providerWallet.noTransactionsMessage')}
              />
            ) : (
              <>
                {txItems.map((tx, index) => (
                  <TransactionRow
                    key={tx.id}
                    tx={tx}
                    last={index === txItems.length - 1}
                  />
                ))}
                {transactions.hasNextPage ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={transactions.isFetchingNextPage}
                    onPress={() => transactions.fetchNextPage()}
                    style={({ pressed }) => [
                      styles.loadMore,
                      { opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.loadMoreText,
                        { color: theme.colors.primary },
                      ]}
                    >
                      {transactions.isFetchingNextPage
                        ? '...'
                        : t('providerWallet.loadMore')}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </Card>
        </View>
      </ScrollView>

      {/* Withdraw modal */}
      <Modal
        visible={withdrawOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setWithdrawOpen(false)}
      >
        {/* Android 15+ draws popups edge to edge: the window no longer shrinks
            for the keyboard and extends under the navigation bar, so the
            sheet has to make room for both itself. */}
        <KeyboardAvoidingView behavior="padding" style={styles.overlay}>
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surface,
                borderTopLeftRadius: theme.radius.lg,
                borderTopRightRadius: theme.radius.lg,
                marginTop: insets.top,
                paddingBottom: insets.bottom + 20,
              },
            ]}
          >
            <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>
              {t('providerWallet.withdrawTitle')}
            </Text>
            <Text
              style={[styles.sheetSubtitle, { color: theme.colors.textMuted }]}
            >
              {t('providerWallet.balance')}: {money(balance)}
            </Text>

            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.sheetBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Input
                label={t('providerWallet.amount')}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="100"
              />

              <Text
                style={[styles.fieldLabel, { color: theme.colors.textMuted }]}
              >
                {t('providerWallet.method')}
              </Text>
              <View style={styles.methodRow}>
                {(['bkash', 'nagad', 'bank'] as WithdrawalMethod[]).map(key => {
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
                        {t(`providerWallet.${key}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Input
                label={t('providerWallet.accountNumber')}
                value={accountNumber}
                onChangeText={setAccountNumber}
                // bKash / Nagad accounts are phone numbers; bank ones may not be.
                keyboardType={method === 'bank' ? 'default' : 'number-pad'}
                autoCapitalize="none"
              />
              <Input
                label={t('providerWallet.accountName')}
                value={accountName}
                onChangeText={setAccountName}
              />

              {formError ? (
                <Text style={[styles.error, { color: theme.colors.danger }]}>
                  {formError}
                </Text>
              ) : null}
            </ScrollView>

            <View style={styles.sheetActions}>
              <Button
                title={t('providerWallet.cancel')}
                variant="ghost"
                onPress={() => setWithdrawOpen(false)}
              />
              <Button
                title={t('providerWallet.submit')}
                onPress={submitWithdrawal}
                loading={requestWithdrawal.isPending}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
};

const BreakdownRow: React.FC<{
  label: string;
  value: string;
  strong?: boolean;
}> = ({ label, value, strong }) => {
  const { theme } = useTheme();
  return (
    <View style={styles.breakdownRow}>
      <Text style={[styles.breakdownLabel, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <Text
        style={[
          strong ? styles.breakdownValueStrong : styles.breakdownValue,
          { color: strong ? theme.colors.primary : theme.colors.text },
        ]}
      >
        {value}
      </Text>
    </View>
  );
};

const TransactionRow: React.FC<{ tx: WalletTransaction; last: boolean }> = ({
  tx,
  last,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const credit = isCredit(tx);
  const labelKey = categoryKey[tx.category] ?? 'categoryAdjustment';

  const subtitle =
    tx.category === 'earning'
      ? [
          formatDate(tx.created_at),
          tx.package_name,
          tx.service_request_id ? `SR #${tx.service_request_id}` : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : [formatDate(tx.created_at), tx.description].filter(Boolean).join(' · ');

  const jobAmount = Number(tx.job_amount ?? 0);
  const providerAmount = Number(tx.provider_amount ?? tx.amount);
  const splitCount = Number(tx.split_count ?? 1);
  const isShared = splitCount > 1 && tx.job_total != null;
  const earningRate =
    jobAmount > 0 ? Math.round((providerAmount / jobAmount) * 100) : null;

  return (
    <View
      style={[
        styles.txItem,
        last
          ? null
          : {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: theme.colors.border,
            },
      ]}
    >
      <View style={styles.txRow}>
        <View style={styles.txText}>
          <Text style={[styles.txTitle, { color: theme.colors.text }]}>
            {t(`providerWallet.${labelKey}`)}
          </Text>
          <Text style={[styles.txMeta, { color: theme.colors.textMuted }]}>
            {subtitle}
          </Text>
        </View>
        <View style={styles.txAmountWrap}>
          <Text
            style={[
              styles.txAmount,
              { color: credit ? theme.colors.success : theme.colors.text },
            ]}
          >
            {credit ? '+' : '-'}
            {money(tx.amount)}
          </Text>
          <Text style={[styles.txBalance, { color: theme.colors.textMuted }]}>
            {money(tx.balance_after)}
          </Text>
        </View>
      </View>

      {tx.category === 'earning' && jobAmount > 0 ? (
        <View
          style={[
            styles.breakdown,
            {
              backgroundColor: theme.colors.surfaceMuted,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Text style={[styles.breakdownTitle, { color: theme.colors.text }]}>
            {tx.service_request_id
              ? `${t('providerWallet.job')} #${tx.service_request_id}`
              : t('providerWallet.jobAmount')}
          </Text>
          <BreakdownRow
            label={t('providerWallet.jobAmount')}
            value={money(isShared ? tx.job_total ?? 0 : jobAmount)}
          />
          {isShared ? (
            <BreakdownRow
              label={t('providerWallet.yourShare', { count: splitCount })}
              value={money(jobAmount)}
            />
          ) : null}
          <BreakdownRow
            label={
              earningRate !== null
                ? `${t('providerWallet.yourEarning')} (${earningRate}%)`
                : t('providerWallet.yourEarning')
            }
            value={money(providerAmount)}
            strong
          />
          <BreakdownRow
            label={t('providerWallet.companyCommission')}
            value={money(tx.company_amount ?? 0)}
          />
          {tx.customer_name ? (
            <BreakdownRow
              label={t('providerWallet.customer')}
              value={tx.customer_name}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const WithdrawalRow: React.FC<{
  item: WithdrawalRequestItem;
  last: boolean;
}> = ({ item, last }) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const labelKey = statusKey[item.status] ?? 'statusPending';

  return (
    <View
      style={[
        styles.txItem,
        last
          ? null
          : {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: theme.colors.border,
            },
      ]}
    >
      <View style={styles.txRow}>
        <View style={styles.txText}>
          <Text style={[styles.txTitle, { color: theme.colors.text }]}>
            {t(`providerWallet.${labelKey}`)} ·{' '}
            {t(`providerWallet.${item.method}`)}
          </Text>
          <Text style={[styles.txMeta, { color: theme.colors.textMuted }]}>
            {item.account_number} · {formatDate(item.created_at)}
          </Text>
        </View>
        <Text style={[styles.txAmount, { color: theme.colors.text }]}>
          {money(item.amount)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 140 },
  balanceCard: { paddingVertical: 20 },
  balanceLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  balanceValue: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 4,
    marginBottom: 14,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 18,
  },
  metaCol: { flex: 1, paddingRight: 4 },
  metaLabel: { fontSize: 10, fontWeight: '600', letterSpacing: 0.6 },
  metaValue: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  hint: { fontSize: 11, marginTop: 8, textAlign: 'center' },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  txItem: { paddingVertical: 12 },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  breakdown: {
    marginTop: 10,
    padding: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    gap: 5,
  },
  breakdownTitle: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 2,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: { fontSize: 11 },
  breakdownValue: { fontSize: 11, fontWeight: '600' },
  breakdownValueStrong: { fontSize: 12, fontWeight: '700' },
  txText: { flex: 1 },
  txTitle: { fontSize: 14, fontWeight: '600' },
  txMeta: { fontSize: 11, marginTop: 2, lineHeight: 15 },
  txAmountWrap: { alignItems: 'flex-end' },
  txAmount: { fontSize: 14, fontWeight: '700' },
  txBalance: { fontSize: 10, marginTop: 2 },
  loadMore: { paddingVertical: 14, alignItems: 'center' },
  loadMoreText: { fontSize: 13, fontWeight: '700' },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    flexShrink: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 10,
  },
  // Only the fields scroll; the title and the buttons always stay visible.
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { gap: 10 },
  sheetTitle: { fontSize: 20, fontWeight: '800' },
  sheetSubtitle: { fontSize: 12, marginBottom: 6 },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginTop: 4,
  },
  methodRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  methodChip: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
  },
  methodText: { fontSize: 13, fontWeight: '600' },
  error: { fontSize: 12, marginTop: 4 },
  sheetActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
});
