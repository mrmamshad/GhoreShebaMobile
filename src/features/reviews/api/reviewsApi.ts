import { client } from '@api';
import type { ApiListResponse, ApiMeta } from '@app-types/api';

/**
 * Who wrote the review. Both parties (seeker/customer and provider) can leave
 * a review for the other after a service request reaches `completed` status.
 *
 * The backend keeps the two rows separate so the admin panel can slice by
 * `author_role` without joining any extra tables.
 */
export type ReviewAuthorRole = 'customer' | 'provider';

/**
 * A rating is an integer in the inclusive range [1, 5]. Anything outside
 * this range must be rejected client-side before the request goes out.
 */
export const MIN_RATING = 1;
export const MAX_RATING = 5;

export const MAX_COMMENT_LENGTH = 500;

export interface ReviewAuthorRef {
  id: number;
  name: string;
  avatar?: string | null;
  role: ReviewAuthorRole;
}

export interface ReviewSubjectRef {
  id: number;
  name: string;
  role: ReviewAuthorRole; // the *other* party's role
}

export interface Review {
  id: number;
  service_request_id: number;
  service_package_name?: string | null;
  rating: number;
  comment: string | null;
  author: ReviewAuthorRef;
  subject: ReviewSubjectRef;
  created_at: string;
  updated_at?: string;
}

export interface ReviewSummary {
  average: number; // 0..5, one decimal is enough for UI
  total: number;
  breakdown: Record<'1' | '2' | '3' | '4' | '5', number>;
}

export interface CreateReviewPayload {
  service_request_id: number;
  rating: number;
  comment?: string;
}

export interface ListReviewsParams {
  page?: number;
  per_page?: number;
}

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

function normalizeList<T>(
  raw: unknown,
  fallbackPerPage: number,
): ApiListResponse<T> {
  const emptyMeta: ApiMeta = {
    current_page: 1,
    last_page: 1,
    per_page: fallbackPerPage,
    total: 0,
  };

  if (!raw || typeof raw !== 'object') {
    return { data: [], meta: emptyMeta };
  }

  const record = raw as Record<string, unknown>;

  const inner =
    record.data && typeof record.data === 'object' && !Array.isArray(record.data)
      ? (record.data as Record<string, unknown>)
      : record;

  const list = Array.isArray(inner.data)
    ? (inner.data as T[])
    : Array.isArray(raw)
    ? (raw as T[])
    : [];

  const meta = (inner.meta as Record<string, unknown> | undefined) ?? inner;
  const num = (v: unknown, fb: number) =>
    typeof v === 'number' && Number.isFinite(v)
      ? v
      : typeof v === 'string' && !Number.isNaN(Number(v))
      ? Number(v)
      : fb;

  return {
    data: list,
    meta: {
      current_page: num(meta.current_page, 1),
      last_page: num(meta.last_page, 1),
      per_page: num(meta.per_page, fallbackPerPage),
      total: num(meta.total, list.length),
    },
  };
}

/**
 * Validate a review payload before hitting the network. Returns a
 * human-readable error string when invalid, or `null` when the payload is
 * safe to send. Also used by the ReviewForm to enable/disable the submit
 * button reactively.
 */
export function validateReview(payload: {
  rating: number;
  comment?: string;
}): string | null {
  if (!Number.isInteger(payload.rating)) {
    return 'Rating must be a whole number of stars.';
  }
  if (payload.rating < MIN_RATING || payload.rating > MAX_RATING) {
    return `Rating must be between ${MIN_RATING} and ${MAX_RATING}.`;
  }
  if (payload.comment && payload.comment.length > MAX_COMMENT_LENGTH) {
    return `Comment can't be longer than ${MAX_COMMENT_LENGTH} characters.`;
  }
  return null;
}

export const reviewsApi = {
  /**
   * Fetch the review the *current* user (customer or provider, inferred from
   * their auth token) left for a specific service request. Returns `null` if
   * they haven't reviewed it yet.
   */
  async getMyReviewForRequest(serviceRequestId: number): Promise<Review | null> {
    const res = await client.get<Envelope<Review | null>>(
      `/reviews/mine/service-requests/${serviceRequestId}`,
    );
    return res.data.data ?? null;
  },

  /**
   * List all reviews for a service request — both parties' feedback. The
   * caller uses this to show what the *other* party wrote about them
   * (e.g. a provider viewing "what did the customer say?"). Returns an
   * empty array when nobody has reviewed yet or when the backend hasn't
   * implemented the endpoint (defensive fallback so the UI never crashes).
   */
  async listForRequest(serviceRequestId: number): Promise<Review[]> {
    try {
      const res = await client.get(
        `/reviews/service-requests/${serviceRequestId}`,
      );
      const raw = res.data as unknown;
      if (Array.isArray(raw)) return raw as Review[];
      if (raw && typeof raw === 'object') {
        const record = raw as Record<string, unknown>;
        // Common Laravel API-Resource shape: { data: [...] }
        if (Array.isArray(record.data)) return record.data as Review[];
        // Envelope shape: { success, data: { data: [...] } } (paginated)
        if (
          record.data &&
          typeof record.data === 'object' &&
          Array.isArray((record.data as Record<string, unknown>).data)
        ) {
          return (record.data as Record<string, unknown>).data as Review[];
        }
      }
      return [];
    } catch (err: unknown) {
      // 404 = endpoint not yet deployed on this backend; treat as empty
      // so the UI degrades gracefully rather than showing an error.
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      if (status === 404) return [];
      throw err;
    }
  },

  /**
   * Submit a new review. The backend uses the caller's role (from the auth
   * token) to determine `author_role` — the client does not send it.
   */
  async create(payload: CreateReviewPayload): Promise<Review> {
    const error = validateReview(payload);
    if (error) {
      throw new Error(error);
    }
    const res = await client.post<Envelope<Review>>('/reviews', payload);
    return res.data.data;
  },

  /**
   * Reviews a customer has *received* — used on the provider's view of a
   * customer profile (future) and for admin dashboards.
   */
  async listForProvider(
    providerId: number,
    params: ListReviewsParams = {},
  ): Promise<ApiListResponse<Review>> {
    const perPage = params.per_page ?? 10;
    const res = await client.get(`/providers/${providerId}/reviews`, {
      params: { page: params.page, per_page: perPage },
    });
    return normalizeList<Review>(res.data, perPage);
  },

  /**
   * Aggregate stats (average, breakdown) for a provider — cheaper than
   * paginating the whole list just to compute the average.
   */
  async getProviderSummary(providerId: number): Promise<ReviewSummary> {
    const res = await client.get<Envelope<ReviewSummary>>(
      `/providers/${providerId}/reviews/summary`,
    );
    return res.data.data;
  },
};
