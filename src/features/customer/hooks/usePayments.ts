import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { customerApi } from '@features/customer/api';
import type { PaymentMethod } from '@features/customer/api';

import { customerQueryKeys } from './usePackages';

export const paymentQueryKeys = {
  all: ['customer', 'payment'] as const,
  detail: (requestId: number) =>
    ['customer', 'payment', requestId] as const,
};

/** Payment status + latest submission for one of the customer's orders. */
export const useServicePayment = (requestId: number | null) =>
  useQuery({
    queryKey: paymentQueryKeys.detail(requestId ?? 0),
    queryFn: () => customerApi.getServicePayment(requestId as number),
    enabled: requestId !== null,
    staleTime: 15_000,
    refetchOnMount: 'always',
  });

type SubmitVars = {
  requestId: number;
  payload:
    | FormData
    | {
        method: PaymentMethod;
        transaction_id?: string;
        sender_number?: string;
        note?: string;
      };
};

export const useSubmitServicePayment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, payload }: SubmitVars) =>
      customerApi.submitServicePayment(requestId, payload),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: paymentQueryKeys.detail(vars.requestId),
      });
      qc.invalidateQueries({
        queryKey: customerQueryKeys.request(vars.requestId),
      });
      qc.invalidateQueries({
        queryKey: customerQueryKeys.requests({}),
      });
    },
  });
};

export const usePayInCash = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (requestId: number) => customerApi.payInCash(requestId),
    onSuccess: (_data, requestId) => {
      qc.invalidateQueries({ queryKey: paymentQueryKeys.detail(requestId) });
    },
  });
};
