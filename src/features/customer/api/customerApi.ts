import { client } from '@api';
import type { ApiListResponse, ApiMeta } from '@app-types/api';

export type ServiceRequestStatus =
  | 'pending'
  | 'assigned'
  | 'active'
  | 'completed'
  | 'cancelled';

export interface ServicePackage {
  id: number;
  package_number?: string | null;
  name: string;
  details?: string | null;
  price: string;
  status: 'active' | 'inactive';
  created_at?: string;
  updated_at?: string;
}

export interface AssignedUserRef {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  type?: string;
  avatar?: string | null;
  selfie_path?: string | null;
  avatar_pending_path?: string | null;
  selfie?: string | null;
  photo?: string | null;
  image?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  employee?: {
    employee_id?: string | null;
    blood_group?: string | null;
    date_of_joining?: string | null;
    verification_url?: string | null;
    primary_registration_type?: string | null;
    registration_types?: string[] | null;
    avatar?: string | null;
    photo?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    division?: { id: number; name: string; bn_name?: string | null } | null;
    district?: { id: number; name: string; bn_name?: string | null } | null;
    upazila?: { id: number; name: string; bn_name?: string | null } | null;
    location_label?: string | null;
  } | null;
}

export interface Shift {
  id: number;
  user_id: number;
  /** Local (Asia/Dhaka) wall-clock "YYYY-MM-DD HH:mm:ss". */
  shift_start: string;
  shift_end: string;
  sort_order: number;
  notes?: string | null;
  user?: AssignedUserRef | null;
}

export interface AssignedHospitalRef {
  id: number;
  name: string;
  contact_person_name?: string;
  clinic_mobile?: string;
}

export interface CustomerServiceRequest {
  id: number;
  customer_id: number;
  service_package_id: number;
  start_date: string;
  start_time?: string | null;
  end_date?: string | null;
  end_time?: string | null;
  status: ServiceRequestStatus;
  notes?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  started_at?: string | null;
  completed_at?: string | null;
  completion_notes?: string | null;
  service_package?: ServicePackage;
  assigned_user?: AssignedUserRef | null;
  /** Time-split provider schedule, ordered by start. Optional/absent for single-provider jobs. */
  shifts?: Shift[];
  assigned_hospital?: AssignedHospitalRef | null;
  /**
   * Normalised latest provider coordinates returned by the backend
   * (employees.latitude/longitude). Null until the provider reports a
   * location from the app.
   */
  provider_location?: { latitude: number; longitude: number } | null;
  created_at?: string;
  updated_at?: string;
}

export interface ListParams {
  search?: string;
  page?: number;
  per_page?: number;
  status?: ServiceRequestStatus | 'all';
  category?: 'health_care_service' | 'other_service';
}

export interface ProviderWorkHistoryItem {
  id: number;
  package_name: string | null;
  completed_at: string | null;
  started_at: string | null;
}

export interface ProviderProfile {
  id: number;
  name: string;
  role: string;
  provider_type?: 'provider' | 'partner' | string | null;
  employee_id?: string | null;
  blood_group?: string | null;
  /** Date the provider joined (ISO `YYYY-MM-DD`). */
  date_of_joining?: string | null;
  verification_url?: string | null;
  /** What the provider actually selected during registration. */
  primary_registration_type?: string | null;
  registration_types?: string[] | null;
  location_label?: string | null;
  division_name?: string | null;
  district_name?: string | null;
  upazila_name?: string | null;
  avatar: string | null;
  selfie_path?: string | null;
  avatar_pending_path?: string | null;
  selfie?: string | null;
  phone: string | null;
  member_since: string | null;
  stats: {
    total_completed: number;
    total_active: number;
  };
  work_history: ProviderWorkHistoryItem[];
}

export interface CreateBookingPayload {
  service_package_id: number;
  start_date: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  notes?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
}

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export type PaymentMethod = 'qr' | 'bkash' | 'nagad' | 'bank';
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'rejected' | 'refunded';

export interface CustomerPayment {
  id: number;
  service_request_id: number;
  amount: number;
  method: PaymentMethod;
  transaction_id: string;
  sender_number?: string | null;
  note?: string | null;
  screenshot_path?: string | null;
  status: 'pending' | 'verified' | 'rejected' | 'refunded';
  paid_at?: string | null;
  verified_at?: string | null;
  rejection_reason?: string | null;
  created_at?: string | null;
}

export interface ServicePaymentInfo {
  service_request_id: number;
  package_name?: string | null;
  amount: number;
  payment_status: PaymentStatus;
  paid_amount: number;
  paid_at?: string | null;
  /** 'cash' once the customer chose Pay in Cash. */
  payment_preference?: 'cash' | null;
  cash_selected_at?: string | null;
  can_pay: boolean;
  methods: PaymentMethod[];
  latest_payment?: CustomerPayment | null;
  history: CustomerPayment[];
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

  if (Array.isArray(raw)) {
    return {
      data: raw as T[],
      meta: { ...emptyMeta, total: raw.length },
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

function unwrap<T>(payload: Envelope<T>): T {
  return payload.data;
}

export const customerApi = {
  async listPackages(
    params: ListParams = {},
  ): Promise<ApiListResponse<ServicePackage>> {
    const perPage = params.per_page ?? 15;
    const res = await client.get('/customer/service-packages', {
      params: {
        search: params.search,
        page: params.page,
        per_page: perPage,
        category: params.category,
      },
    });
    return normalizeList<ServicePackage>(res.data, perPage);
  },

  async getPackage(id: number): Promise<ServicePackage> {
    const res = await client.get<Envelope<ServicePackage>>(
      `/customer/service-packages/${id}`,
    );
    return unwrap(res.data);
  },

  async listRequests(
    params: ListParams = {},
  ): Promise<ApiListResponse<CustomerServiceRequest>> {
    const perPage = params.per_page ?? 15;
    const res = await client.get('/customer/service-requests', {
      params: {
        status: params.status,
        page: params.page,
        per_page: perPage,
      },
    });
    return normalizeList<CustomerServiceRequest>(res.data, perPage);
  },

  async getRequest(id: number): Promise<CustomerServiceRequest> {
    const res = await client.get<Envelope<CustomerServiceRequest>>(
      `/customer/service-requests/${id}`,
    );
    return unwrap(res.data);
  },

  async createBooking(
    payload: CreateBookingPayload,
  ): Promise<CustomerServiceRequest> {
    const res = await client.post<Envelope<CustomerServiceRequest>>(
      '/customer/service-requests',
      payload,
    );
    return unwrap(res.data);
  },

  async getProviderProfile(
    providerId: number,
    serviceRequestId?: number,
  ): Promise<ProviderProfile> {
    const response = await client.get<Envelope<ProviderProfile>>(
      `/customer/providers/${providerId}`,
      serviceRequestId
        ? { params: { service_request_id: serviceRequestId } }
        : undefined,
    );
    const profile = unwrap(response.data);
    if (!profile.avatar && serviceRequestId) {
      try {
        const orderRes = await client.get<Envelope<CustomerServiceRequest>>(
          `/customer/service-requests/${serviceRequestId}`,
        );
        const order = unwrap(orderRes.data);
        if (order.assigned_user?.id === providerId) {
          const fallback =
            order.assigned_user.avatar ||
            order.assigned_user.selfie_path ||
            order.assigned_user.avatar_pending_path ||
            order.assigned_user.selfie;
          if (fallback) {
            profile.avatar = fallback;
          }
        }
      } catch {
        // Ignore fallback failure
      }
    }
    return profile;
  },

  async cancelBooking(id: number): Promise<CustomerServiceRequest> {
    const res = await client.patch<Envelope<CustomerServiceRequest>>(
      `/customer/service-requests/${id}/cancel`,
    );
    return unwrap(res.data);
  },

  /** Attendance ticks for one of the customer's own bookings (read-only). */
  async getVisits(
    serviceRequestId: number,
    month?: string,
  ): Promise<VisitsResponse> {
    const res = await client.get<Envelope<VisitsResponse>>(
      `/customer/service-requests/${serviceRequestId}/visits`,
      month ? { params: { month } } : undefined,
    );
    return unwrap(res.data);
  },

  /** Register this device's FCM token so assignment updates push to the customer. */
  async registerDeviceToken(token: string, platform: string): Promise<void> {
    await client.post('/customer/device-tokens', {
      token,
      platform,
    });
  },

  /** Remove this device's FCM binding on logout. */
  async unregisterDeviceToken(token: string): Promise<void> {
    await client.delete('/customer/device-tokens', {
      data: { token },
    });
  },

  /** Payment summary for one of the customer's service requests. */
  async getServicePayment(requestId: number): Promise<ServicePaymentInfo> {
    const res = await client.get<Envelope<ServicePaymentInfo>>(
      `/customer/service-requests/${requestId}/payment`,
    );
    return res.data.data;
  },

  /** Tell the admin the customer will pay in cash. Idempotent. */
  async payInCash(requestId: number): Promise<ServicePaymentInfo> {
    const res = await client.post<Envelope<ServicePaymentInfo>>(
      `/customer/service-requests/${requestId}/pay-in-cash`,
    );
    return res.data.data;
  },

  /** Submit a manual QR payment (multipart when a screenshot is attached). */
  async submitServicePayment(
    requestId: number,
    payload:
      | FormData
      | {
          method: PaymentMethod;
          transaction_id?: string;
          sender_number?: string;
          note?: string;
        },
  ): Promise<CustomerPayment> {
    const isFormData =
      typeof FormData !== 'undefined' && payload instanceof FormData;
    const res = await client.post<Envelope<CustomerPayment>>(
      `/customer/service-requests/${requestId}/payments`,
      payload,
      isFormData
        ? { headers: { 'Content-Type': 'multipart/form-data' } }
        : undefined,
    );
    return res.data.data;
  },
};

export interface ServiceVisitRecord {
  id: number;
  service_date: string;
  marked_by?: number | null;
}

export interface VisitsResponse {
  service_request_id: number;
  visits: ServiceVisitRecord[];
  total: number;
}
