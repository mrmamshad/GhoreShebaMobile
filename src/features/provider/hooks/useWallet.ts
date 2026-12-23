import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { providerApi } from '@features/provider/api';
import type {
  SavePayoutAccountsPayload,
  WalletTransaction,
  WithdrawalPayload,
} from '@features/provider/api';

export const walletQueryKeys = {
  all: ['provider', 'wallet'] as const,
  summary: () => ['provider', 'wallet', 'summary'] as const,
  transactions: () => ['provider', 'wallet', 'transactions'] as const,
  withdrawals: () => ['provider', 'wallet', 'withdrawals'] as const,
};

const payoutAccountsKey = ['provider', 'payout-accounts'] as const;

export const WALLET_PAGE_SIZE = 20;

/** Balance / commission / pending-withdrawal summary. */
export const useWallet = (enabled = true) =>
  useQuery({
    queryKey: walletQueryKeys.summary(),
    queryFn: providerApi.getWallet,
    enabled,
    staleTime: 30_000,
    refetchOnMount: 'always',
  });

/** Paginated ledger (earnings, commission entries, withdrawals). */
export const useWalletTransactions = (enabled = true) =>
  useInfiniteQuery({
    queryKey: walletQueryKeys.transactions(),
    queryFn: ({ pageParam }) =>
      providerApi.getWalletTransactions(pageParam, WALLET_PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: last =>
      last.meta?.has_more ? last.meta.current_page + 1 : undefined,
    enabled,
  });

/** Paginated withdrawal requests with their status. */
export const useWithdrawals = (enabled = true) =>
  useInfiniteQuery({
    queryKey: walletQueryKeys.withdrawals(),
    queryFn: ({ pageParam }) =>
      providerApi.getWithdrawals(pageParam, WALLET_PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: last =>
      last.meta?.has_more ? last.meta.current_page + 1 : undefined,
    enabled,
  });

/** Saved bKash / Nagad / bank details. */
export const usePayoutAccounts = () =>
  useQuery({
    queryKey: payoutAccountsKey,
    queryFn: providerApi.getPayoutAccounts,
    staleTime: 30_000,
  });

export const useSavePayoutAccounts = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: SavePayoutAccountsPayload) =>
      providerApi.savePayoutAccounts(payload),
    onSuccess: data => qc.setQueryData(payoutAccountsKey, data),
  });
};

export const useRequestWithdrawal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: WithdrawalPayload) =>
      providerApi.requestWithdrawal(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: walletQueryKeys.all });
    },
  });
};

export const flattenTransactions = (
  pages: { items: WalletTransaction[] }[] | undefined,
): WalletTransaction[] => pages?.flatMap(page => page.items) ?? [];
