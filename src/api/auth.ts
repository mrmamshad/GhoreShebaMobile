import { client } from './client';

export type UserKind = 'staff' | 'provider' | 'customer';

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  alternative_number?: string | null;
  type?: string;
  provider_type?: 'provider' | 'partner' | string | null;
  status?: string;
  employee_id?: string | null;
  blood_group?: string | null;
  verification_url?: string | null;
  avatar?: string | null;
  selfie?: string | null;
  /** Selfie staged for admin approval (not yet live). */
  avatar_pending?: string | null;
  /** HR employee record (providers) — carries registration types and location. */
  employee?: {
    employee_id?: string | null;
    blood_group?: string | null;
    /** Date the provider joined (ISO `YYYY-MM-DD`). */
    date_of_joining?: string | null;
    verification_url?: string | null;
    designation?: { name?: string | null } | null;
    /** First service selected at signup — headline role. */
    primary_registration_type?: string | null;
    registration_types?: string[] | null;
    division_id?: number | null;
    district_id?: number | null;
    upazila_id?: number | null;
    division?: { id: number; name: string; bn_name?: string | null } | null;
    district?: { id: number; name: string; bn_name?: string | null } | null;
    upazila?: { id: number; name: string; bn_name?: string | null } | null;
    location_label?: string | null;
  } | null;
  customer_id?: string | null;
  created_at?: string | null;
}

export interface UpdateProfilePayload {
  name?: string;
  address?: string | null;
  contact_number?: string | null;
  alternative_number?: string | null;
  email?: string | null;
  /** New profile image (selfie) — multipart object `{ uri, name, type }`. */
  avatar?: { uri: string; name: string; type: string } | null;
}

export interface ChangePasswordPayload {
  password: string;
  password_confirmation: string;
}

export interface LoginResponse {
  success: boolean;
  message?: string;
  token: string;
  token_type: string;
  user_kind?: UserKind;
  user: User;
  /**
   * Latest Terms & Conditions text for this user's audience. Delivered inline
   * with the login response so the app can prompt for acceptance without a
   * follow-up round-trip. `null` / empty means the admin has not published
   * a T&C for this user type — skip the popup.
   */
  terms_conditions?: string | null;
}

/**
 * Payload the mobile app posts to `/provider/register` when a caregiver
 * self-registers from the login screen. The backend creates a *pending*
 * `users` row (`is_verified = false`) that cannot log in until an admin
 * flips the verification flag from the web panel.
 *
 * In the current multi-step flow the payload is sent as `multipart/form-data`
 * so the three required verification documents (NID, Trade License,
 * Certificate) can travel with the same request. The full JSON-shaped
 * payload is documented here for reference / for tests that mock the
 * network call; the transport itself uses `FormData`.
 */
export interface RegisterProviderPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
  gender?: 'male' | 'female' | 'other';
  date_of_birth?: string; // YYYY-MM-DD
  address_line_1?: string;
  address_line_2?: string;
  city?: string;
  emergency_contact_name?: string;
  emergency_contact_relationship?: string;
  emergency_contact_number?: string;
  // Files travel as `documents[nid]`, `documents[trade_license]`,
  // `documents[certificate]` in the multipart body; the TypeScript
  // signature just documents the slots.
  documents?: {
    nid?: unknown;
    trade_license?: unknown;
    certificate?: unknown;
  };
  /**
   * Live selfie captured during registration, uploaded as multipart
   * field `selfie` (image/*, max ~5 MB). Backend stores it alongside
   * the verification documents and exposes it in the admin panel so
   * reviewers can visually match the applicant to their NID.
   */
  selfie?: unknown;
}

/**
 * Response for `/provider/register`. On success the backend does **not**
 * return an auth token — the account is created in a pending state and the
 * app should show a "waiting for admin verification" screen instead of
 * signing the user in.
 */
export interface RegisterProviderResponse {
  success: boolean;
  message?: string;
  /** `pending_verification` | `active`. */
  status?: string;
  user?: Pick<User, 'id' | 'name' | 'email' | 'phone' | 'type' | 'status'>;
}

/**
 * Payload posted to `POST /api/customer/register` from the Service Seeker
 * self-registration screen.
 *
 * Contract (mirrors `CustomerAuthController::register`):
 *   - `name`       : required, string, ≤ 255 chars
 *   - `phone`      : required, unique across `customers.contact_number`
 *   - `password` + `password_confirmation` : Laravel's `confirmed` rule,
 *     min 6 chars.
 *   - `email`      : optional. If supplied, must be unique among customers.
 *   - `address`    : optional free-form address.
 *   - `nid_number` : optional NID card number printed on the card.
 *   - `nid_front`  : required uploaded file (jpg/png/pdf ≤ 5 MB) — the
 *     front face of the NID (photo + basic details).
 *   - `nid_back`   : required uploaded file (jpg/png/pdf ≤ 5 MB) — the
 *     back face of the NID (address + signature).
 *   - `selfie`     : required uploaded file (jpg/png ≤ 5 MB) — live-
 *     captured selfie used to match the applicant against their NID.
 *
 * Because the file slots are actual files, the mobile app posts this
 * payload as `multipart/form-data`; the `unknown` types on file slots
 * mirror the provider payload convention. Server returns a
 * `pending_verification` envelope (no auth token) — the caller should
 * route to the PendingVerification screen instead of auto-logging in.
 */
export interface RegisterCustomerPayload {
  name: string;
  phone: string;
  password: string;
  password_confirmation: string;
  email?: string;
  address?: string;
  nid_number?: string;
  nid_front?: unknown;
  nid_back?: unknown;
  selfie?: unknown;
}

/**
 * Response for `/customer/register`. Mirrors `RegisterProviderResponse`
 * — no token is returned, only a `pending_verification` status envelope
 * so the mobile app can navigate to the same "waiting for admin
 * approval" screen used for providers.
 */
export interface RegisterCustomerResponse {
  success: boolean;
  message?: string;
  status?: string;
  user?: Pick<User, 'id' | 'name' | 'email' | 'phone' | 'status'>;
}

export interface TermsAcceptancePayload {
  app_version?: string;
  device_id?: string;
}

export interface TermsAcceptanceResponse {
  success: boolean;
  message?: string;
  acceptance?: {
    id: number;
    user_type: 'service_provider' | 'service_seeker';
    accepted_at: string;
  };
}

export interface MeResponse {
  success: boolean;
  user_kind: UserKind;
  user: User;
}

export const authApi = {
  loginStaff: async (
    email: string,
    password: string,
  ): Promise<LoginResponse> => {
    const res = await client.post<LoginResponse>('/auth/login', {
      email,
      password,
    });
    return res.data;
  },

  loginCustomer: async (
    identifier: string,
    password: string,
  ): Promise<LoginResponse> => {
    const res = await client.post<LoginResponse>('/customer/login', {
      identifier,
      password,
    });
    return res.data;
  },

  /**
   * Self-service Service Seeker (customer) registration. The backend now
   * gates the account behind admin verification, so the response is a
   * `pending_verification` envelope with no token — the caller should
   * route to the shared PendingVerification screen instead of trying to
   * sign the user in.
   *
   * Accepts either a plain JSON payload (for tests / documentation) or a
   * pre-built `FormData` (used by the mobile wizard so it can attach the
   * NID scan + live selfie files). Multipart bodies get a longer
   * timeout because camera photos can be several megabytes each.
   */
  registerCustomer: async (
    payload: RegisterCustomerPayload | FormData,
  ): Promise<RegisterCustomerResponse> => {
    const isFormData =
      typeof FormData !== 'undefined' && payload instanceof FormData;
    const res = await client.post<RegisterCustomerResponse>(
      '/customer/register',
      payload,
      isFormData
        ? {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 60_000,
          }
        : undefined,
    );
    return res.data;
  },

  /**
   * Self-service Service Provider registration. Creates a pending account
   * that must be verified from the web admin panel before the user can sign
   * in. The response deliberately does NOT contain an auth token — the
   * caller should navigate to the "pending verification" screen instead of
   * treating the response like a successful login.
   *
   * Accepts either a plain JSON payload (for tests / documentation) or a
   * pre-built `FormData` (used by the mobile wizard so it can attach the
   * three required verification documents). When a `FormData` is passed
   * we set the `Content-Type` header to `multipart/form-data` and let
   * axios' native form serializer generate the correct boundary.
   */
  registerProvider: async (
    payload: RegisterProviderPayload | FormData,
  ): Promise<RegisterProviderResponse> => {
    const isFormData =
      typeof FormData !== 'undefined' && payload instanceof FormData;
    // TEMP debug: log the outgoing request so we can confirm the app
    // actually reaches this branch and prints the target URL on the
    // Metro console. Remove once end-to-end registration is verified.
    // eslint-disable-next-line no-console
    console.log(
      '[registerProvider] POST /provider/register isFormData=',
      isFormData,
    );
    try {
      const res = await client.post<RegisterProviderResponse>(
        '/provider/register',
        payload,
        isFormData
          ? {
              headers: { 'Content-Type': 'multipart/form-data' },
              // Give large document uploads more headroom than the
              // default API timeout — big camera photos can push
              // 3–4 MB per file.
              timeout: 60_000,
            }
          : undefined,
      );
      // eslint-disable-next-line no-console
      console.log(
        '[registerProvider] SUCCESS status=',
        res.status,
        'body=',
        res.data,
      );
      return res.data;
    } catch (err: unknown) {
      // eslint-disable-next-line no-console
      console.log(
        '[registerProvider] ERROR',
        (
          err as {
            message?: string;
            response?: { status?: number; data?: unknown };
          }
        )?.message,
        'status=',
        (err as { response?: { status?: number } })?.response?.status,
        'body=',
        (err as { response?: { data?: unknown } })?.response?.data,
      );
      throw err;
    }
  },

  logout: async (kind: UserKind = 'staff'): Promise<void> => {
    const url = kind === 'customer' ? '/customer/logout' : '/auth/logout';
    await client.post(url);
  },

  me: async (kind: UserKind = 'staff'): Promise<MeResponse> => {
    const url = kind === 'customer' ? '/customer/me' : '/auth/me';
    const res = await client.get<
      | MeResponse
      | { success: boolean; user_kind?: UserKind; data: { user: User } }
    >(url);
    // Staff /auth/me wraps user in data.user
    const raw = res.data as {
      success: boolean;
      user_kind?: UserKind;
      user?: User;
      data?: { user: User };
    };
    const user = raw.user ?? raw.data?.user;
    const userKind: UserKind = raw.user_kind ?? 'staff';
    if (!user) {
      throw new Error('Malformed /me response');
    }
    return { success: raw.success, user_kind: userKind, user };
  },

  updateCustomerProfile: async (
    payload: UpdateProfilePayload,
  ): Promise<User> => {
    const body =
      payload.avatar !== undefined && payload.avatar !== null
        ? new FormData()
        : payload;
    if (body instanceof FormData) {
      for (const [key, value] of Object.entries(payload)) {
        if (key !== 'avatar' && value !== undefined && value !== null) {
          body.append(key, String(value));
        }
      }
      body.append('avatar', payload.avatar as unknown as Blob);
    }
    const res = await client.patch<{
      success: boolean;
      user: User;
      user_kind?: UserKind;
    }>('/customer/me', body);
    return res.data.user;
  },

  changeCustomerPassword: async (
    payload: ChangePasswordPayload,
  ): Promise<void> => {
    await client.patch('/customer/me/password', payload);
  },

  // Staff / provider profile endpoints (backend routes: PUT /api/profile,
  // PUT /api/profile/password). Field names differ from the customer
  // endpoints intentionally to match the existing backend contract.
  updateStaffProfile: async (payload: {
    /** Only the profile photo can be changed from the app. */
    selfie?: { uri: string; name: string; type: string } | null;
  }): Promise<User> => {
    const body =
      payload.selfie !== undefined && payload.selfie !== null
        ? new FormData()
        : payload;
    if (body instanceof FormData) {
      body.append('selfie', payload.selfie as unknown as Blob);
    }
    const res = await client.put<{
      success: boolean;
      data: { user: User };
    }>('/profile', body);
    return res.data.data.user;
  },

  changeStaffPassword: async (payload: {
    password: string;
    password_confirmation: string;
  }): Promise<void> => {
    await client.put('/profile/password', payload);
  },

  /**
   * Record that the currently authenticated Service Provider has accepted
   * the T&C shown in their most recent login response. Requires a valid
   * bearer token (the axios interceptor attaches it automatically).
   */
  acceptProviderTerms: async (
    payload: TermsAcceptancePayload = {},
  ): Promise<TermsAcceptanceResponse> => {
    const res = await client.post<TermsAcceptanceResponse>(
      '/provider/terms/accept',
      payload,
    );
    return res.data;
  },

  /**
   * Record that the currently authenticated Service Seeker (customer) has
   * accepted the T&C shown in their most recent login response.
   */
  acceptCustomerTerms: async (
    payload: TermsAcceptancePayload = {},
  ): Promise<TermsAcceptanceResponse> => {
    const res = await client.post<TermsAcceptanceResponse>(
      '/customer/terms/accept',
      payload,
    );
    return res.data;
  },

  /**
   * Fetch the current Terms & Conditions text for one of the public
   * audiences (`service_provider` or `service_seeker`) BEFORE the user
   * has logged in.
   *
   * Used by the mobile registration screens so we can render the T&C
   * body next to the "I agree" checkbox that gates the Submit button.
   * The post-login popup still handles per-session acceptance via
   * `acceptProviderTerms` / `acceptCustomerTerms`.
   */
  getPublicTerms: async (
    kind: 'service_provider' | 'service_seeker',
  ): Promise<{
    kind: string;
    text: string;
    hash: string | null;
    length: number;
  }> => {
    const res = await client.get(`/terms/${kind}`);
    return res.data;
  },

  /** @deprecated Use `loginStaff` instead. */
  login: async (email: string, password: string): Promise<LoginResponse> => {
    return authApi.loginStaff(email, password);
  },

  /** @deprecated Use `me()` instead. */
  user: async (): Promise<User> => {
    const result = await authApi.me('staff');
    return result.user;
  },
};
