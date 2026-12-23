import {
  PAYOUT_METHODS,
  type PayoutAccounts,
  type PayoutDetails,
  type PayoutMethod,
} from '@features/payout/payoutAccounts';
import { client } from '@api';
import type { ApiListResponse, ApiMeta } from '@app-types/api';
import type {
  AssignedHospitalRef,
  CustomerServiceRequest,
  ServicePackage,
  ServiceRequestStatus,
  Shift,
} from '@features/customer/api';

export interface CustomerRef {
  id: number;
  name: string;
  email?: string;
  contact_number?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
}

/**
 * The three states a provider can be in for an admin-assigned job:
 *   pending_response — admin assigned; provider hasn't accepted/rejected yet.
 *   accepted         — provider agreed to take on the job.
 *   rejected         — provider declined; admin needs to reassign.
 * Legacy jobs (assigned before this flow shipped) have `null` here and
 * the mobile UI treats them as accepted for backwards compatibility.
 */
export type ProviderAssignmentStatus =
  | 'pending_response'
  | 'accepted'
  | 'rejected'
  // "Broadcast pool" — admin pushed the job to every provider; whoever
  // taps Accept first (atomically claimed server-side) wins the job.
  | 'broadcast_pool';

/**
 * A provider task is the same underlying ServiceRequest but seen from the
 * provider's angle — the customer is fully loaded, the assigned_user is the
 * provider themselves.
 */
export interface ProviderServiceRequest
  extends Omit<CustomerServiceRequest, 'customer_id'> {
  customer_id: number;
  customer?: CustomerRef;
  service_package?: ServicePackage;
  assigned_hospital?: AssignedHospitalRef | null;
  // Provider's response to the admin's assignment. See
  // ProviderAssignmentStatus for the values and null semantics.
  assignment_status?: ProviderAssignmentStatus | null;
  assignment_responded_at?: string | null;
  assignment_rejection_reason?: string | null;
  // Shift schedule (all providers) and this provider's own slots. A provider
  // that is only a shift member has is_primary_assignee === false and can
  // view the job but not change its status.
  shifts?: Shift[];
  my_shifts?: Shift[];
  is_primary_assignee?: boolean;
}

export interface ListTasksParams {
  status?: ServiceRequestStatus | 'all';
  page?: number;
  per_page?: number;
}

export interface TodaySnapshot {
  is_available: boolean;
  now: string;
  today_count: number;
  active_count: number;
  next_up: ProviderServiceRequest | null;
  today_jobs: ProviderServiceRequest[];
}

export interface WeekSchedule {
  from: string;
  to: string;
  jobs: ProviderServiceRequest[];
}

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

interface ListEnvelope<T> {
  success: boolean;
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    has_more: boolean;
    total: number;
  };
}

export type WithdrawalMethod = PayoutMethod;

export interface SavedPayoutAccounts {
  default_method: PayoutMethod | null;
  accounts: PayoutAccounts;
}

export interface SavePayoutAccountsPayload {
  default_payout_method: PayoutMethod;
  payout_accounts: PayoutAccounts;
}

export interface ProviderWallet {
  commission_rate: number;
  balance: number;
  held_balance: number;
  total_earned: number;
  currency: string;
  pending_withdrawals: number;
}

export interface WalletTransaction {
  id: number;
  type: 'credit' | 'debit' | 'hold' | 'release';
  category: string;
  amount: string | number;
  gross_amount?: string | number | null;
  /** Whole package price, when the job was shared between providers. */
  job_total?: string | number | null;
  /** How many providers the job price was divided between. */
  split_count?: number | null;
  balance_after: string | number;
  reference_type?: string | null;
  reference_id?: number | null;
  description?: string | null;
  created_at?: string | null;
  // Enriched by the provider transactions endpoint for job earnings.
  job_amount?: number;
  provider_amount?: number;
  company_amount?: number;
  customer_name?: string | null;
  provider_name?: string | null;
  package_name?: string | null;
  service_request_id?: number | null;
}

export interface WithdrawalRequestItem {
  id: number;
  amount: string | number;
  method: WithdrawalMethod;
  account_number: string;
  account_name?: string | null;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  admin_note?: string | null;
  processed_at?: string | null;
  created_at?: string | null;
}

export interface WalletPage<T> {
  items: T[];
  meta: ListEnvelope<T>['meta'];
}

export interface WithdrawalPayload {
  amount: number;
  method: WithdrawalMethod;
  account_number: string;
  account_name?: string;
  bank_name?: string;
  branch_name?: string;
  routing_number?: string;
}

export interface ProviderVisit {
  id: number;
  service_date: string;
  marked_by?: number | null;
}

export interface ProviderVisitsResponse {
  service_request_id: number;
  visits: ProviderVisit[];
  total: number;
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

  if (
    record.data &&
    typeof record.data === 'object' &&
    !Array.isArray(record.data)
  ) {
    const inner = record.data as Record<string, unknown>;
    if (Array.isArray(inner.data)) {
      return {
        data: inner.data as T[],
        meta: buildMeta(
          inner,
          fallbackPerPage,
          (inner.data as unknown[]).length,
        ),
      };
    }
  }

  if (Array.isArray(record.data)) {
    return {
      data: record.data as T[],
      meta: buildMeta(record, fallbackPerPage, record.data.length),
    };
  }

  return { data: [], meta: emptyMeta };
}

function buildMeta(
  source: Record<string, unknown>,
  fallbackPerPage: number,
  fallbackCount: number,
): ApiMeta {
  const meta = (source.meta as Record<string, unknown> | undefined) ?? source;
  const num = (v: unknown, fb: number) =>
    typeof v === 'number' && Number.isFinite(v)
      ? v
      : typeof v === 'string' && !Number.isNaN(Number(v))
      ? Number(v)
      : fb;

  return {
    current_page: num(meta.current_page ?? source.current_page, 1),
    last_page: num(meta.last_page ?? source.last_page, 1),
    per_page: num(meta.per_page ?? source.per_page, fallbackPerPage),
    total: num(meta.total ?? source.total, fallbackCount),
  };
}

interface RawPayoutAccounts {
  default_method: PayoutMethod | null;
  accounts: Partial<
    Record<PayoutMethod, Record<keyof PayoutDetails, string | null>>
  >;
}

/** Form fields need strings, the API sends null for blank ones. */
const toSavedPayoutAccounts = (
  raw: RawPayoutAccounts,
): SavedPayoutAccounts => {
  const accounts: PayoutAccounts = {};
  for (const method of PAYOUT_METHODS) {
    const row = raw.accounts[method];
    if (!row) continue;
    accounts[method] = {
      account_number: row.account_number ?? '',
      account_name: row.account_name ?? '',
      bank_name: row.bank_name ?? '',
      branch_name: row.branch_name ?? '',
      routing_number: row.routing_number ?? '',
    };
  }
  return { default_method: raw.default_method, accounts };
};

export const providerApi = {
  async listTasks(
    params: ListTasksParams = {},
  ): Promise<ApiListResponse<ProviderServiceRequest>> {
    const perPage = params.per_page ?? 15;
    const res = await client.get('/provider/service-requests', {
      params: {
        status: params.status,
        page: params.page,
        per_page: perPage,
      },
    });
    return normalizeList<ProviderServiceRequest>(res.data, perPage);
  },

  async getTask(id: number): Promise<ProviderServiceRequest> {
    const res = await client.get<Envelope<ProviderServiceRequest>>(
      `/provider/service-requests/${id}`,
    );
    return res.data.data;
  },

  async startTask(id: number): Promise<ProviderServiceRequest> {
    const res = await client.patch<Envelope<ProviderServiceRequest>>(
      `/provider/service-requests/${id}/start`,
    );
    return res.data.data;
  },

  /**
   * Provider accepts an admin-assigned task. Unblocks `start` afterwards
   * and marks the assignment as accepted on the admin panel.
   */
  async acceptTask(id: number): Promise<ProviderServiceRequest> {
    const res = await client.patch<Envelope<ProviderServiceRequest>>(
      `/provider/service-requests/${id}/accept`,
    );
    return res.data.data;
  },

  /**
   * Provider rejects an admin-assigned task. Clears the assignment on
   * the server and sends the row back to the pending queue so the admin
   * can reassign to someone else. `reason` is optional.
   */
  async rejectTask(
    id: number,
    reason?: string,
  ): Promise<ProviderServiceRequest> {
    const res = await client.patch<Envelope<ProviderServiceRequest>>(
      `/provider/service-requests/${id}/reject`,
      reason ? { reason } : {},
    );
    return res.data.data;
  },

  async completeTask(
    id: number,
    completionNotes?: string,
  ): Promise<ProviderServiceRequest> {
    const res = await client.patch<Envelope<ProviderServiceRequest>>(
      `/provider/service-requests/${id}/complete`,
      { completion_notes: completionNotes },
    );
    return res.data.data;
  },

  async getToday(): Promise<TodaySnapshot> {
    const res = await client.get<Envelope<TodaySnapshot>>('/provider/today');
    return res.data.data;
  },

  async getSchedule(from?: string): Promise<WeekSchedule> {
    const res = await client.get<Envelope<WeekSchedule>>('/provider/schedule', {
      params: from ? { from } : undefined,
    });
    return res.data.data;
  },

  /**
   * Register the current device's FCM push token with the backend so
   * the admin's "Notify all providers" broadcast can reach this
   * device. Idempotent server-side (unique on token). Called on login
   * and whenever FCM rotates the token.
   */
  async registerDeviceToken(token: string, platform: string): Promise<void> {
    await client.post('/provider/device-tokens', {
      token,
      platform,
    });
  },

  async unregisterDeviceToken(token: string): Promise<void> {
    await client.delete('/provider/device-tokens', {
      data: { token },
    });
  },

  async setAvailability(isAvailable: boolean): Promise<boolean> {
    const res = await client.patch<Envelope<{ is_available: boolean }>>(
      '/provider/availability',
      { is_available: isAvailable },
    );
    return res.data.data.is_available;
  },

  /** Attendance ticks (done days) for one of the provider's assigned jobs. */
  async getVisits(
    serviceRequestId: number,
    month?: string,
  ): Promise<ProviderVisitsResponse> {
    const res = await client.get<Envelope<ProviderVisitsResponse>>(
      `/provider/service-requests/${serviceRequestId}/visits`,
      month ? { params: { month } } : undefined,
    );
    return res.data.data;
  },

  /**
   * Mark one service day as done for an assigned job. Idempotent — the
   * backend upserts, so tapping a day twice is harmless.
   */
  async addVisit(
    serviceRequestId: number,
    serviceDate: string,
  ): Promise<ProviderVisitsResponse['visits'][number]> {
    const res = await client.post<Envelope<{ visit: ProviderVisit }>>(
      `/provider/service-requests/${serviceRequestId}/visits`,
      { service_date: serviceDate },
    );
    return res.data.data.visit;
  },

  /**
   * Update provider's live GPS location during an active journey.
   */
  async updateLocation(
    serviceRequestId: number,
    location: {
      latitude: number;
      longitude: number;
      heading?: number | null;
      speed?: number | null;
    },
  ): Promise<void> {
    try {
      await client.post(
        `/provider/service-requests/${serviceRequestId}/location`,
        location,
      );
    } catch {
      // Non-blocking telemetry fallback
    }
  },

  async getWallet(): Promise<ProviderWallet> {
    const res = await client.get<Envelope<ProviderWallet>>('/provider/wallet');
    return res.data.data;
  },

  async getWalletTransactions(
    page = 1,
    perPage = 20,
  ): Promise<WalletPage<WalletTransaction>> {
    const res = await client.get<ListEnvelope<WalletTransaction>>(
      '/provider/wallet/transactions',
      { params: { page, per_page: perPage } },
    );
    return { items: res.data.data ?? [], meta: res.data.meta };
  },

  async getWithdrawals(
    page = 1,
    perPage = 20,
  ): Promise<WalletPage<WithdrawalRequestItem>> {
    const res = await client.get<ListEnvelope<WithdrawalRequestItem>>(
      '/provider/wallet/withdrawals',
      { params: { page, per_page: perPage } },
    );
    return { items: res.data.data ?? [], meta: res.data.meta };
  },

  async getPayoutAccounts(): Promise<SavedPayoutAccounts> {
    const res = await client.get<Envelope<RawPayoutAccounts>>(
      '/provider/payout-accounts',
    );
    return toSavedPayoutAccounts(res.data.data);
  },

  async savePayoutAccounts(
    payload: SavePayoutAccountsPayload,
  ): Promise<SavedPayoutAccounts> {
    const res = await client.put<Envelope<RawPayoutAccounts>>(
      '/provider/payout-accounts',
      payload,
    );
    return toSavedPayoutAccounts(res.data.data);
  },

  async requestWithdrawal(
    payload: WithdrawalPayload,
  ): Promise<WithdrawalRequestItem> {
    const res = await client.post<Envelope<WithdrawalRequestItem>>(
      '/provider/wallet/withdrawals',
      payload,
    );
    return res.data.data;
  },
};
