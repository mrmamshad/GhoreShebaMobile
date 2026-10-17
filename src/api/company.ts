import { client } from './client';

export interface CompanySettings {
  /**
   * Company WhatsApp support number in international format, digits only
   * (e.g. '8801XXXXXXXXX'). Set from the web panel's Company Settings and
   * powers the floating WhatsApp support button in the app. Empty string
   * when the admin has not configured a number yet.
   */
  whatsappNumber: string;
}

/**
 * Fetch company-wide settings that the web admin manages from the
 * "Company Settings" panel.
 *
 * This endpoint is public (no auth token required) so the WhatsApp support
 * button can render on any screen. The mobile app treats the returned
 * `whatsapp_number` as the single source of truth — there is no hardcoded
 * fallback, so updating the number in the web panel instantly changes the
 * number the app dials.
 */
interface CompanySettingsEnvelope {
  success?: boolean;
  message?: string;
  data?: {
    whatsapp_number?: string | null;
  } | null;
}

// Default country calling code used when the admin saves a local number
// (one that starts with a leading zero, e.g. Bangladeshi '01781513106').
const DEFAULT_COUNTRY_CODE = '880';

/**
 * Normalise a human-entered WhatsApp number into the digits-only,
 * country-code-prefixed form that `wa.me` requires.
 *
 * Admins in the web panel type numbers inconsistently — with a leading
 * '+', spaces, dashes, or a local leading '0'. WhatsApp rejects anything
 * that isn't bare international digits (e.g. it errors on '01781513106'
 * and on '+880...' in a wa.me path), so we clean it here:
 *
 *   '+880 1781-513106' -> '8801781513106'
 *   '01781513106'      -> '8801781513106'  (leading 0 → country code)
 *   '8801781513106'    -> '8801781513106'  (already correct)
 *
 * Returns '' for empty/whitespace input so the button stays hidden.
 */
export const normaliseWhatsAppNumber = (raw: string): string => {
  // Strip everything except digits (drops '+', spaces, dashes, etc.).
  const digits = (raw ?? '').replace(/\D+/g, '');
  if (!digits) return '';

  // A leading '0' means a local number was entered; swap it for the
  // country calling code so wa.me can resolve it.
  if (digits.startsWith('0')) {
    return `${DEFAULT_COUNTRY_CODE}${digits.slice(1)}`;
  }

  return digits;
};

export const companyApi = {
  getSettings: async (): Promise<CompanySettings> => {
    // The backend wraps the payload in a `{ success, message, data }`
    // envelope, so the number lives at `data.whatsapp_number`.
    const res = await client.get<CompanySettingsEnvelope>('/company-settings');
    return {
      whatsappNumber: normaliseWhatsAppNumber(
        res.data?.data?.whatsapp_number ?? '',
      ),
    };
  },
};
