import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { authApi } from '@api';
import type { LoginResponse, User, UserKind } from '@api';
import { env } from '@app-config';
import { sessionEvents, tokenStorage } from '@shared/api';
import { clearFcmTokenRegistration } from '../../../services/notifications';

import {
  clearPendingAcceptance,
  getOrCreateDeviceId,
  hashText,
  queuePendingAcceptance,
  readAcceptedRecord,
  readPendingAcceptance,
  shouldPromptTerms,
  writeAcceptedRecord,
} from '../lib/termsCache';

const KIND_STORAGE_KEY = '@ghore_sheba_user_kind';

/**
 * The mobile app is intentionally scoped to the two end-user roles.
 * Company / admin / staff accounts must use the web admin panel — if the
 * backend hands us a staff token (either because the user typed their
 * admin creds into the Provider tab, or because a stored session belongs
 * to a staff account) we reject it here so it can never reach the
 * navigator or render the company dashboard.
 */
const ALLOWED_MOBILE_KINDS: readonly UserKind[] = ['customer', 'provider'];

/**
 * Thrown by `applyLoginResponse` when the server authenticated the user
 * but the returned `user_kind` is not one this app is allowed to sign
 * in. LoginScreen catches this and surfaces a translated message.
 */
export class UnsupportedUserKindError extends Error {
  readonly kind = 'unsupported_user_kind' as const;
  readonly userKind: UserKind | undefined;

  constructor(userKind: UserKind | undefined) {
    super(
      'This account type cannot sign in from the mobile app. Please use the web admin panel.',
    );
    this.name = 'UnsupportedUserKindError';
    this.userKind = userKind;
  }
}

function isAllowedMobileKind(kind: UserKind | undefined): boolean {
  return !!kind && (ALLOWED_MOBILE_KINDS as readonly string[]).includes(kind);
}

export interface PendingTerms {
  text: string;
  hash: string;
  userKind: UserKind;
  userId: number;
}

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  userKind: UserKind | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  loginStaff: (email: string, password: string) => Promise<void>;
  loginCustomer: (identifier: string, password: string) => Promise<void>;
  /**
   * Self-service Service Seeker registration. The backend now gates the
   * account behind admin verification (same flow as providers), so this
   * hook **does not** sign the user in — the caller should navigate to
   * `PendingVerification` after the returned promise resolves.
   *
   * The payload accepts either a plain object (for simple flows / tests)
   * or a pre-built `FormData` so the mobile screen can attach the NID
   * scan + selfie files without this context needing to know the
   * multipart wire format.
   */
  registerCustomer: (
    payload:
      | {
          name: string;
          phone: string;
          password: string;
          password_confirmation: string;
          email?: string;
          address?: string;
          nid_number?: string;
        }
      | FormData,
  ) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
  refreshUser: () => Promise<void>;

  /* -------------------- Terms & Conditions -------------------- */
  /** Latest T&C text received for the signed-in user, shown from Settings. */
  termsText: string | null;
  /** T&C text to prompt the user with, or null if nothing to accept. */
  pendingTerms: PendingTerms | null;
  /**
   * Record acceptance of the currently-pending terms. Attempts to POST to the
   * backend once; if that fails, retries once; if that also fails, queues the
   * acceptance locally so it can be flushed on the next successful backend
   * contact and resolves anyway so the user can continue.
   * Returns `true` if synced to backend, `false` if queued locally.
   */
  acceptTerms: () => Promise<boolean>;
  /** Reject the pending terms and log the user out. */
  rejectTerms: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function persistKind(kind: UserKind | null): Promise<void> {
  try {
    if (kind) {
      await tokenStorage.setValue(KIND_STORAGE_KEY, kind);
    } else {
      await tokenStorage.removeValue(KIND_STORAGE_KEY);
    }
  } catch {
    // Non-fatal — kind will be re-derived by /me on next launch.
  }
}

async function readKind(): Promise<UserKind | null> {
  try {
    const value = await tokenStorage.getValue(KIND_STORAGE_KEY);
    if (value === 'staff' || value === 'provider' || value === 'customer') {
      return value;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Post the acceptance to the correct endpoint for this user kind.
 * `customer` → /customer/terms/accept
 * `staff`/`provider` → /provider/terms/accept
 */
async function postAcceptance(
  kind: UserKind,
  payload: { app_version?: string; device_id?: string },
): Promise<void> {
  if (kind === 'customer') {
    await authApi.acceptCustomerTerms(payload);
  } else {
    await authApi.acceptProviderTerms(payload);
  }
}

/** Best-effort flush of any queued acceptance from a previous session. */
async function flushQueuedAcceptance(): Promise<void> {
  const pending = await readPendingAcceptance();
  if (!pending) return;
  try {
    await postAcceptance(pending.user_kind as UserKind, {
      app_version: pending.app_version,
      device_id: pending.device_id,
    });
    await clearPendingAcceptance();
  } catch {
    // Leave it queued; next successful login will try again.
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [userKind, setUserKind] = useState<UserKind | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingTerms, setPendingTerms] = useState<PendingTerms | null>(null);
  const [termsText, setTermsText] = useState<string | null>(null);

  // Keep the raw device ID around so we don't hit AsyncStorage on every submit.
  const deviceIdRef = useRef<string | null>(null);

  useEffect(() => {
    (async () => {
      deviceIdRef.current = await getOrCreateDeviceId();
      // Opportunistically flush any queued acceptance from a prior session.
      flushQueuedAcceptance();
    })();
  }, []);

  useEffect(() => {
    let isMounted = true;

    const bootstrapSession = async () => {
      try {
        const storedToken = await tokenStorage.get();
        if (!storedToken) {
          return;
        }

        const storedKind = (await readKind()) ?? 'staff';
        const result = await authApi.me(storedKind);

        // Same guard as `applyLoginResponse` — if a stored session
        // belongs to a company / admin / staff account (e.g. left over
        // from a prior build that allowed those logins) refuse to
        // resume it and clear the token so the user lands back on the
        // login screen instead of the company dashboard.
        if (!isAllowedMobileKind(result.user_kind)) {
          await tokenStorage.clear();
          await persistKind(null);
          return;
        }

        if (isMounted) {
          setUser(result.user);
          setToken(storedToken);
          setUserKind(result.user_kind);
          const acceptedTerms = await readAcceptedRecord(result.user.id);
          setTermsText(acceptedTerms?.text ?? null);
          await persistKind(result.user_kind);
        }
      } catch {
        await tokenStorage.clear();
        await persistKind(null);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    bootstrapSession();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = sessionEvents.onSessionExpired(() => {
      setUser(null);
      setToken(null);
      setUserKind(null);
      setPendingTerms(null);
      setTermsText(null);
      persistKind(null);
      clearFcmTokenRegistration(null).catch(() => {});
    });

    return unsubscribe;
  }, []);

  const applyLoginResponse = useCallback(
    async (result: LoginResponse, fallbackKind: UserKind) => {
      const kind = result.user_kind ?? fallbackKind;

      // Hard block for company / admin / staff accounts. We do this
      // BEFORE persisting the token so a rejected login leaves no trace
      // on disk, and we fire a best-effort server-side logout so the
      // issued token is revoked and can't be reused.
      if (!isAllowedMobileKind(kind)) {
        try {
          // Temporarily attach the token to the axios client for the
          // logout call — client.ts reads from tokenStorage on each
          // request, so a transient set/clear is the simplest path
          // without plumbing a raw-token variant of logout.
          await tokenStorage.set(result.token);
          await authApi.logout(kind);
        } catch {
          // Best-effort only; even if the server-side revoke fails we
          // still refuse to sign the user in on the client.
        } finally {
          await tokenStorage.clear();
          await persistKind(null);
        }
        throw new UnsupportedUserKindError(kind);
      }

      await tokenStorage.set(result.token);
      await persistKind(kind);
      setUser(result.user);
      setToken(result.token);
      setUserKind(kind);

      const termsText = result.terms_conditions?.trim() || null;
      setTermsText(termsText);

      // Terms & Conditions handling.
      //
      // Product decision (Aug 2026): Service Providers AND Service Seekers
      // must be shown the T&C on EVERY login, regardless of whether the
      // text has changed since their last acceptance. This makes the
      // acceptance an explicit act tied to the current session — users
      // cannot silently drift onto an updated policy just because their
      // cached hash still matches, and each login produces a fresh row
      // in the backend acceptance log for audit purposes.
      //
      // The blocking modal offers Accept (continues into the app) and
      // Reject (fires `rejectTerms` → logs out and drops the user back
      // on the login screen).
      if (termsText) {
        setPendingTerms({
          text: termsText,
          hash: hashText(termsText),
          userKind: kind,
          userId: result.user.id,
        });
      } else {
        setPendingTerms(null);
      }
    },
    [],
  );

  const loginStaff = useCallback(
    async (email: string, password: string) => {
      const res = await authApi.loginStaff(email, password);
      await applyLoginResponse(res, 'staff');
    },
    [applyLoginResponse],
  );

  const loginCustomer = useCallback(
    async (identifier: string, password: string) => {
      const res = await authApi.loginCustomer(identifier, password);
      await applyLoginResponse(res, 'customer');
    },
    [applyLoginResponse],
  );

  const registerCustomer = useCallback(
    async (
      payload:
        | {
            name: string;
            phone: string;
            password: string;
            password_confirmation: string;
            email?: string;
            address?: string;
            nid_number?: string;
          }
        | FormData,
    ) => {
      // Backend now returns a `pending_verification` envelope (no token),
      // so we deliberately do NOT touch the login pipeline here. The
      // calling screen is expected to navigate to `PendingVerification`
      // on the resolved promise — same pattern as `registerProvider`.
      await authApi.registerCustomer(payload);
    },
    [],
  );

  const logout = useCallback(async () => {
    const kind = userKind ?? 'staff';
    try {
      await clearFcmTokenRegistration(
        kind === 'customer' || kind === 'provider' ? kind : null,
      );
      await authApi.logout(kind);
    } catch {
      // Local logout should always succeed.
    } finally {
      setUser(null);
      setToken(null);
      setUserKind(null);
      setPendingTerms(null);
      setTermsText(null);
      await tokenStorage.clear();
      await persistKind(null);
    }
  }, [userKind]);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    const kind = userKind ?? 'staff';
    const result = await authApi.me(kind);
    setUser(result.user);
    setUserKind(result.user_kind);
  }, [token, userKind]);

  const acceptTerms = useCallback(async (): Promise<boolean> => {
    if (!pendingTerms) return true;

    const payload = {
      app_version: env.appVersion,
      device_id: deviceIdRef.current ?? undefined,
    };

    // Local record we'll persist as soon as the user has agreed, so we don't
    // re-prompt on a second attempt or if the app is closed mid-sync.
    const record = {
      user_id: pendingTerms.userId,
      user_kind: pendingTerms.userKind,
      hash: pendingTerms.hash,
      accepted_at: new Date().toISOString(),
      text: pendingTerms.text,
    };
    await writeAcceptedRecord(record);

    // Try once, then retry once. Third failure → queue and continue.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await postAcceptance(pendingTerms.userKind, payload);
        await clearPendingAcceptance();
        setPendingTerms(null);
        return true;
      } catch {
        if (attempt === 1) {
          // Queue for later retry.
          await queuePendingAcceptance({
            user_id: pendingTerms.userId,
            user_kind: pendingTerms.userKind,
            hash: pendingTerms.hash,
            app_version: payload.app_version,
            device_id: payload.device_id,
            queued_at: new Date().toISOString(),
          });
          setPendingTerms(null);
          return false;
        }
      }
    }
    // Unreachable, but keeps TypeScript happy.
    return false;
  }, [pendingTerms]);

  const rejectTerms = useCallback(async () => {
    setPendingTerms(null);
    await logout();
  }, [logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      userKind,
      isLoading,
      isAuthenticated: Boolean(user && token),
      loginStaff,
      loginCustomer,
      registerCustomer,
      logout,
      setUser,
      refreshUser,
      termsText,
      pendingTerms,
      acceptTerms,
      rejectTerms,
    }),
    [
      isLoading,
      loginStaff,
      loginCustomer,
      registerCustomer,
      logout,
      refreshUser,
      token,
      user,
      userKind,
      termsText,
      pendingTerms,
      acceptTerms,
      rejectTerms,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
};
