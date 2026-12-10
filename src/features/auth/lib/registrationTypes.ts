/**
 * Whitelist of "service capability" values a provider can pick during
 * mobile self-registration.
 *
 * ## Must stay in sync with the backend
 *
 * The **keys** here are the machine values that go on the wire (POST
 * body `registration_type`), and they MUST match the keys in
 * `config/ghore_sheba.php` → `provider_registration_types` on the
 * backend. Laravel validates the incoming value against that same
 * whitelist via the `in:` rule in
 * `ProviderRegistrationController::register`, so any drift here would
 * bounce every submission with a 422.
 *
 * The **labelKey** points at an i18n string, so we can render the
 * dropdown in either English or Bangla without hard-coding the label
 * into the source. Adding a new type is a three-line change:
 *   1. Add the row here.
 *   2. Add matching `providerRegisterTypes.<key>` translations
 *      (EN + BN).
 *   3. Add the same key/value on the backend config.
 *
 * Order below is the order the dropdown renders — most-common
 * services first, "others" last.
 */
export interface RegistrationTypeOption {
  /** Machine value stored on `employees.registration_type`. */
  readonly value: string;
  /** i18n key resolved through `t('providerRegisterTypes.<key>')`. */
  readonly labelKey: string;
}

export const PROVIDER_REGISTRATION_TYPES: readonly RegistrationTypeOption[] = [
  { value: 'patient_attendant', labelKey: 'providerRegisterTypes.patient_attendant' },
  { value: 'caregiver', labelKey: 'providerRegisterTypes.caregiver' },
  { value: 'baby_caregiver', labelKey: 'providerRegisterTypes.baby_caregiver' },
  { value: 'nursing', labelKey: 'providerRegisterTypes.nursing' },
  { value: 'cleaning', labelKey: 'providerRegisterTypes.cleaning' },
  { value: 'event_management', labelKey: 'providerRegisterTypes.event_management' },
  { value: 'digital_marketing', labelKey: 'providerRegisterTypes.digital_marketing' },
  { value: 'website_development', labelKey: 'providerRegisterTypes.website_development' },
  { value: 'rent_a_car', labelKey: 'providerRegisterTypes.rent_a_car' },
  { value: 'ac_service', labelKey: 'providerRegisterTypes.ac_service' },
  { value: 'plumber', labelKey: 'providerRegisterTypes.plumber' },
  { value: 'electric_work', labelKey: 'providerRegisterTypes.electric_work' },
  {
    value: 'rehab_movement_specialist',
    labelKey: 'providerRegisterTypes.rehab_movement_specialist',
  },
  {
    value: 'medical_doctor',
    labelKey: 'providerRegisterTypes.medical_doctor',
  },
  {
    value: 'helping_hands',
    labelKey: 'providerRegisterTypes.helping_hands',
  },
  {
    value: 'caretaker',
    labelKey: 'providerRegisterTypes.caretaker',
  },
  {
    value: 'tour_guide_foreign_visitors',
    labelKey: 'providerRegisterTypes.tour_guide_foreign_visitors',
  },
  {
    value: 'tutor',
    labelKey: 'providerRegisterTypes.tutor',
  },
  { value: 'others', labelKey: 'providerRegisterTypes.others' },
] as const;

/** Type of any allowed `registration_type` string. */
export type ProviderRegistrationType =
  (typeof PROVIDER_REGISTRATION_TYPES)[number]['value'];
