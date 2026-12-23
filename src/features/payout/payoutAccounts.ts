/**
 * Where a provider wants their money sent (bKash / Nagad / bank).
 *
 * Shared by registration, the profile screen and the withdrawal form. The
 * keys match the backend's `PayoutAccountService`.
 */
export type PayoutMethod = 'bkash' | 'nagad' | 'bank';

export interface PayoutDetails {
  account_number: string;
  account_name: string;
  bank_name: string;
  branch_name: string;
  routing_number: string;
}

export type PayoutAccounts = Partial<Record<PayoutMethod, PayoutDetails>>;

export const PAYOUT_METHODS: PayoutMethod[] = ['bkash', 'nagad', 'bank'];

export const EMPTY_PAYOUT_DETAILS: PayoutDetails = {
  account_number: '',
  account_name: '',
  bank_name: '',
  branch_name: '',
  routing_number: '',
};

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

/** Bangla keyboards type Bangla digits; accounts are stored in English ones. */
const toEnglishDigits = (value: string): string =>
  value.replace(/[০-৯]/g, digit => String(BANGLA_DIGITS.indexOf(digit)));

export const isPayoutFilled = (details?: PayoutDetails): boolean =>
  !!details && Object.values(details).some(value => value?.trim());

export const cleanPayoutDetails = (
  method: PayoutMethod,
  details: PayoutDetails,
): PayoutDetails => {
  const number = toEnglishDigits(details.account_number).trim();
  const isBank = method === 'bank';
  return {
    account_number: isBank
      ? number
      : number.replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, ''),
    account_name: details.account_name.trim(),
    bank_name: isBank ? details.bank_name.trim() : '',
    branch_name: isBank ? details.branch_name.trim() : '',
    routing_number: isBank
      ? toEnglishDigits(details.routing_number).trim()
      : '',
  };
};

/** Translation key of the first problem, or null when the details are fine. */
export const payoutError = (
  method: PayoutMethod,
  details: PayoutDetails,
): string | null => {
  const clean = cleanPayoutDetails(method, details);
  if (method !== 'bank') {
    return /^01[3-9]\d{8}$/.test(clean.account_number)
      ? null
      : 'payout.errorMobile';
  }
  if (!clean.bank_name) return 'payout.errorBankName';
  if (!clean.account_name) return 'payout.errorHolder';
  if (!clean.account_number) return 'payout.errorAccount';
  return null;
};

/** First filled-in method with a problem; blank methods are simply skipped. */
export const findPayoutProblem = (
  accounts: PayoutAccounts,
): { method: PayoutMethod; error: string } | null => {
  for (const method of PAYOUT_METHODS) {
    const details = accounts[method];
    if (!details || !isPayoutFilled(details)) continue;
    const error = payoutError(method, details);
    if (error) return { method, error };
  }
  return null;
};

/** Only the filled-in methods, cleaned up and ready to send. */
export const payoutPayload = (accounts: PayoutAccounts): PayoutAccounts => {
  const payload: PayoutAccounts = {};
  for (const method of PAYOUT_METHODS) {
    const details = accounts[method];
    if (details && isPayoutFilled(details)) {
      payload[method] = cleanPayoutDetails(method, details);
    }
  }
  return payload;
};
