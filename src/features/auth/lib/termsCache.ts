import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Terms & Conditions acceptance cache.
 *
 * The mobile app receives the current T&C text inside every successful login
 * response. To avoid asking the same user to accept the same unchanged text
 * on every login, we hash the text and remember the hash they last accepted.
 *
 * If the incoming text hashes to a different value (admin updated it) we
 * show the popup again. If it matches — we skip it.
 *
 * We also persist a synthetic device ID once per install so the backend can
 * correlate acceptance rows to the same device across sessions without
 * requiring a native device-info dependency.
 */

const ACCEPTED_KEY = '@ghore_seba_accepted_terms';
const DEVICE_ID_KEY = '@ghore_seba_device_id';
const PENDING_KEY = '@ghore_seba_pending_terms_acceptance';

export interface AcceptedTermsRecord {
  user_id: number;
  user_kind: string;
  hash: string;
  accepted_at: string;
  /** Latest Terms & Conditions text accepted by this user. */
  text?: string;
}

export interface PendingAcceptance {
  user_id: number;
  user_kind: string;
  hash: string;
  app_version?: string;
  device_id?: string;
  queued_at: string;
}

/**
 * Fast non-cryptographic string hash (FNV-1a 32-bit). Good enough for the
 * "has the text changed since last acceptance?" comparison without pulling
 * in a crypto library. Returned as an unsigned base-36 string.
 */
export function hashText(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/** Read the last-accepted record for a specific user. */
export async function readAcceptedRecord(
  userId: number,
): Promise<AcceptedTermsRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(`${ACCEPTED_KEY}:${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AcceptedTermsRecord;
    return parsed;
  } catch {
    return null;
  }
}

/** Persist that a user has accepted a specific hash. */
export async function writeAcceptedRecord(
  record: AcceptedTermsRecord,
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      `${ACCEPTED_KEY}:${record.user_id}`,
      JSON.stringify(record),
    );
  } catch {
    // Best-effort. Worst case the user sees the popup again next login.
  }
}

/**
 * Should the popup be shown for this user given the incoming text?
 *
 * Rules:
 *   - Empty / null text → no.
 *   - No local record for this user → yes.
 *   - Local record hash differs from incoming hash → yes.
 *   - Otherwise → no.
 */
export async function shouldPromptTerms(
  userId: number,
  incomingText: string | null | undefined,
): Promise<boolean> {
  if (!incomingText || incomingText.trim().length === 0) return false;
  const record = await readAcceptedRecord(userId);
  if (!record) return true;
  return record.hash !== hashText(incomingText);
}

/**
 * Ensure a stable synthetic device ID exists for this install and return it.
 * We keep it in AsyncStorage so subsequent launches (and re-installs on the
 * same profile) send the same value. Not a hardware identifier — good for
 * grouping acceptance rows without requiring `react-native-device-info`.
 */
export async function getOrCreateDeviceId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
  } catch {
    // fall through and create a fresh one
  }

  const random = Math.random().toString(36).slice(2, 10);
  const timestamp = Date.now().toString(36);
  const generated = `${Platform.OS}-${timestamp}-${random}`;

  try {
    await AsyncStorage.setItem(DEVICE_ID_KEY, generated);
  } catch {
    // best-effort
  }
  return generated;
}

/**
 * When the accept POST fails after a retry, queue the acceptance locally so
 * we can flush it on the next successful backend contact.
 */
export async function queuePendingAcceptance(
  entry: PendingAcceptance,
): Promise<void> {
  try {
    await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(entry));
  } catch {
    // best-effort
  }
}

export async function readPendingAcceptance(): Promise<PendingAcceptance | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingAcceptance;
  } catch {
    return null;
  }
}

export async function clearPendingAcceptance(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PENDING_KEY);
  } catch {
    // best-effort
  }
}
