/**
 * Shared types for the multi-step provider registration flow.
 *
 * Each step reads from and writes to a single `RegistrationFormState`
 * object owned by `RegisterProviderScreen`. Persisting state in the
 * orchestrator (rather than per-step) means the user can freely navigate
 * back and forth without losing anything they've typed.
 */

import type { PayoutAccounts, PayoutMethod } from '@features/payout';

export type Gender = 'male' | 'female' | 'other';
export type ProviderType = 'provider' | 'partner';

/**
 * A single document that the user has selected from their device.
 * The `uri` is a local file URI (`file://…` on Android, `ph://…` or a
 * temp path on iOS). We keep the picker-provided `type` + `name` around
 * because axios' FormData polyfill needs both to build a valid
 * multipart part.
 */
export interface PickedFile {
  uri: string;
  name: string;
  type: string;
  size: number;
}

export type DocumentSlot =
  | 'nid_front'
  | 'nid_back'
  | 'trade_license'
  | 'certificate';

export interface RegistrationFormState {
  // Step 1 — Basic
  providerType: ProviderType;
  name: string;
  email: string;
  phone: string;
  password: string;
  passwordConfirmation: string;
  gender: Gender | null;
  bloodGroup: string;
  dateOfBirth: string; // ISO YYYY-MM-DD, empty string when not set
  /**
   * Service capabilities this provider is registering under. Multi-
   * select — a caregiver may sign up as e.g. `['caregiver', 'nursing']`.
   * Empty array = nothing chosen yet (step 1 validation blocks
   * advancing until at least one is picked). Backend whitelists the
   * allowed values in `config/ghore_sheba.php`; the mobile counterpart
   * lives in `src/features/auth/lib/registrationTypes.ts` and MUST
   * stay in sync with it (drift → 422 on submit).
   */
  registrationTypes: string[];

  // Step 2 — Contact
  divisionId: number | null;
  divisionName: string;
  districtId: number | null;
  districtName: string;
  upazilaId: number | null;
  upazilaName: string;
  serviceAreaIds: number[];
  serviceAreaNames: string[];
  addressLine1: string;
  addressLine2: string;
  city: string;
  emergencyName: string;
  emergencyRelationship: string;
  emergencyPhone: string;

  // Step 3 — Documents (all three required for verification) + selfie
  documents: Partial<Record<DocumentSlot, PickedFile>>;
  /**
   * Live selfie captured by the provider during registration. Required
   * on the mobile flow so the admin panel can visually match the
   * applicant to their NID / trade licence. Image-only (JPEG/PNG),
   * uploaded as multipart field `selfie` alongside the documents.
   */
  selfie?: PickedFile;

  // Step 4 — Payment. The selected method becomes the main one.
  payoutMethod: PayoutMethod;
  payoutAccounts: PayoutAccounts;
}

export const emptyRegistrationForm: RegistrationFormState = {
  providerType: 'provider',
  name: '',
  email: '',
  phone: '',
  password: '',
  passwordConfirmation: '',
  gender: null,
  bloodGroup: '',
  dateOfBirth: '',
  registrationTypes: [],
  divisionId: null,
  divisionName: '',
  districtId: null,
  districtName: '',
  upazilaId: null,
  upazilaName: '',
  serviceAreaIds: [],
  serviceAreaNames: [],
  addressLine1: '',
  addressLine2: '',
  city: '',
  emergencyName: '',
  emergencyRelationship: '',
  emergencyPhone: '',
  documents: {},
  selfie: undefined,
  payoutMethod: 'bkash',
  payoutAccounts: {},
};

export const REQUIRED_DOCUMENT_SLOTS: DocumentSlot[] = [
  'nid_front',
  'nid_back',
  'trade_license',
  'certificate',
];
