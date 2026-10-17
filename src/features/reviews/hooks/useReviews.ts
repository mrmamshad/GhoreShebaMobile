import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { reviewsApi } from '@features/reviews/api';
import type {
  CreateReviewPayload,
  ListReviewsParams,
} from '@features/reviews/api';

export const reviewQueryKeys = {
  all: ['reviews'] as const,
  mineForRequest: (requestId: number) =>
    ['reviews', 'mine', 'request', requestId] as const,
  forRequest: (requestId: number) =>
    ['reviews', 'request', requestId] as const,
  providerList: (providerId: number, params: ListReviewsParams = {}) =>
    ['reviews', 'provider', providerId, params] as const,
  providerSummary: (providerId: number) =>
    ['reviews', 'provider', providerId, 'summary'] as const,
};

/**
 * Loads the current user's own review for a service request (if any). Used
 * on the order/task detail screens so we can either show "Rate this order"
 * or the review they already left.
 */
export const useMyReviewForRequest = (
  requestId: number | null,
  enabled: boolean = true,
) =>
  useQuery({
    queryKey: reviewQueryKeys.mineForRequest(requestId ?? 0),
    queryFn: () => reviewsApi.getMyReviewForRequest(requestId as number),
    enabled: enabled && requestId !== null && requestId > 0,
  });

/**
 * All reviews left for a specific service request (from both parties).
 * A provider uses this on the Task Detail screen to see what the
 * customer wrote about them, and vice-versa. Consumers typically pluck
 * a specific `author.role` (`'customer'` or `'provider'`) out of the
 * list rather than showing every review inline.
 */
export const useReviewsForRequest = (
  requestId: number | null,
  enabled: boolean = true,
) =>
  useQuery({
    queryKey: reviewQueryKeys.forRequest(requestId ?? 0),
    queryFn: () => reviewsApi.listForRequest(requestId as number),
    enabled: enabled && requestId !== null && requestId > 0,
  });

export const useProviderReviews = (
  providerId: number | null,
  params: ListReviewsParams = {},
) =>
  useQuery({
    queryKey: reviewQueryKeys.providerList(providerId ?? 0, params),
    queryFn: () =>
      reviewsApi.listForProvider(providerId as number, params),
    enabled: providerId !== null && providerId > 0,
  });

export const useProviderReviewSummary = (providerId: number | null) =>
  useQuery({
    queryKey: reviewQueryKeys.providerSummary(providerId ?? 0),
    queryFn: () => reviewsApi.getProviderSummary(providerId as number),
    enabled: providerId !== null && providerId > 0,
  });

export const useCreateReview = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateReviewPayload) => reviewsApi.create(payload),
    onSuccess: review => {
      // Refresh everything that could show the new review: the caller's own
      // "did I review this" query, and the subject's aggregate stats.
      qc.invalidateQueries({
        queryKey: reviewQueryKeys.mineForRequest(review.service_request_id),
      });
      qc.invalidateQueries({ queryKey: reviewQueryKeys.all });
    },
  });
};
