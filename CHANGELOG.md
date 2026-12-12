# Changelog

All notable changes to this project will be documented in this file.

The format is loosely based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.19.2] — 2026-12-12

### Changed

- **Provider wallet history:** each completed job now renders its own
  bordered breakdown card — Job #, job amount, earning %, company
  commission and customer — so multiple jobs are easy to compare.
- Added extra bottom padding so the floating support/SOS buttons no longer
  cover the last job card.
- Version bumped to `1.19.2` — Android `versionCode 38` / `versionName
  "1.19.2"`.

## [1.19.1] — 2026-12-12

### Added

- **Provider wallet breakdown:** each job earning now shows the job amount,
  the provider's share and the company commission (plus package and
  customer), so the split is visible in the app.

### Changed

- Version bumped to `1.19.1` — Android `versionCode 37` / `versionName
  "1.19.1"`.

## [1.19.0] — 2026-12-12

### Added

- **Provider wallet:** balance card on the provider profile + a full wallet
  screen (available / on-hold / total earned, commission %, paginated
  ledger) and withdrawal requests via bKash / Nagad / Bank (min ৳100).
- **Admin wallet module:** provider commission field on create/edit,
  provider wallet ledger, withdrawal approval queue and company commission
  wallet.
- Debug builds now target the local Laravel API (`adb reverse`); release
  builds keep using production.

### Fixed

- Wallet summary meta columns no longer collide.
- Withdrawal section header now says "Withdrawals" (it lists paid and
  rejected requests too).

### Changed

- Version bumped to `1.19.0` — Android `versionCode 36` / `versionName
  "1.19.0"`; `package.json` + `env.appVersion` kept in lockstep.

## [1.18.9] — 2026-12-11

### Added

- **Profile payment QR:** official Ghore Seba merchant Bangla QR (cropped
  from the bank artwork, with its white quiet zone preserved) shown on the
  provider's own profile and on the customer's provider profile (opened
  from service details). Compact tile under the identity card; tapping
  opens a large, high-contrast modal for scanning.
- **Digital ID card:** front & back employee ID card, a dedicated "My ID"
  screen for providers, and the same card embedded in the customer's order
  detail and provider profile. Tapping the employee ID opens the ID screen.
- **Notifications navigation:** the notification inbox is now registered in
  both the customer and provider navigators, and the dashboard bell opens it.

### Changed

- Version bumped to `1.18.9` — Android `versionCode 35` / `versionName
  "1.18.9"`; `package.json` + `env.appVersion` kept in lockstep.
- FCM migrated to the Firebase modular Messaging API (no deprecation
  warnings).
- Tests added for the notifications API, digital ID card and live tracking.
- **Login screen:** redesigned layout and validation flow.
- **Registration:** selfie field and provider edit-profile updates.
- **Provider:** Today screen and dashboard refinements.
- **Debug builds:** now use the production API base URL
  (`https://app.ghoreseba.com/api`) by design, so debug and release behave
  the same against the live backend.

## [1.18.8] — 2026-12-07

### Added

- **In-app notification inbox:** paginated list, unread count (polled), mark
  one / mark all read, shared by the customer and provider apps.
- **FCM for both roles:** push registration now runs for customers as well as
  providers; assignment/order pushes deep-link to the relevant screen;
  tokens are re-synced per role/account and unregistered on logout.
- **Provider live location:** endpoint to report GPS position during an
  active journey, plus device-token unregistration.
- **Location hierarchy picker:** Division → District → Upazila selector used
  in registration; `/locations` API client.
- **Server-driven dashboard banners:** banner slider now loads from
  `/banners`.
- **Android location permissions:** fine/coarse location, with location
  hardware features marked `required="false"`; Maps API key manifest
  placeholder.

### Changed

- Notification sound native module and Android channel wiring.
- Version bumped to `1.18.8` — Android `versionCode 34` / `versionName
  "1.18.8"`.

## [1.18.7] — 2026-11-26

### Added

- **Customer booking address picker:** Google Maps + geolocation with an
  explicit permission disclosure, plus an address selection modal.
- **Live tracking card:** map, route polyline and "call provider" action on
  the customer order detail.
- **Provider task detail:** map/navigation and location updates for assigned
  jobs.
- Google Play Services Location config (`playServicesLocationVersion`) and
  iOS location usage description.

### Fixed

- `Card` now accepts `StyleProp<ViewStyle>` for composed styles.
- Test setup updated and `locationService` unit tests added.

## [1.18.6] — 2026-11-22

### Added

- Brand icon assets (Facebook, globe, phone) for profile/contact links.

### Fixed

- Storage URL resolution: avatar/selfie paths with a duplicated `storage/`
  prefix no longer produce broken image URLs; added `getAvatarPath` fallback
  chain.

## [1.18.5] — 2026-11-14

### Added

- **Registration role confirmation:** new screen shown before customer or
  provider signup so the account type is confirmed explicitly.

## [1.18.4] — 2026-10-31

### Changed

- Version bumped to `1.18.4` — Android `versionCode 29` / `versionName "1.18.4"`.
- Removed `READ_MEDIA_IMAGES` permission to comply with Google Play Photo & Video policy (system photo picker used).

## [1.18.3] — 2026-10-31

### Changed

- Version bumped to `1.18.3` — Android `versionCode 28` / `versionName "1.18.3"`; `package.json` + `env.appVersion` kept in lockstep.
- Play Store release build for company account.

## [1.18.2] — 2026-10-17

### Fixed

- **About Us screen (Mission / Vision):** the built-in fallback copy now
  mirrors the current content served by `GET /about/mission-vision`, so the
  screen no longer visibly swaps text once the server response arrives. The
  live fetch is intentionally kept so web-admin edits still propagate to the
  app without shipping a new build.

### Changed

- Version bumped to `1.18.2` — Android `versionCode 27` / `versionName
  "1.18.2"`; `package.json` + `env.appVersion` kept in lockstep.

## [1.17.0] — 2026-08-17

### Changed

- **Provider profile:** email hidden on every order status (API + customer view).
- **Dashboard:** health care & other service tiles now use branded icons; category tiles' title/subtitle tinted with the SOS colour.
- **Dashboard header:** time-based greeting ("Good morning/afternoon/evening/night") with the signed-in user's name.
- **Dashboard banners:** replaced slider images with the two new campaign banners.
- **Category screens:** "Health Care Service" / "Other Service" header titles tinted with the SOS colour.

## [1.11.0] — 2026-08-05

### Added

- **Customer registration:** gender (male/female) + date-of-birth fields (wheel picker, same as provider).
- **Selfie chooser modal:** centered dialog — brown bold title, brown subtitle, green OK/action text.
- **Profile selfie edit (customer + provider):** upload new selfie from Edit Profile → stored as profile image (avatar), shown on web admin views.
- **Provider registration:** NID split into front + back uploads (mirrors customer); "Academic / Professional Certificate" label.
- **Provider gender:** "other" option removed (male/female only).
- **Password change without current password** (session-authenticated, customer + provider).
- **Colored order status pills** (completed=green, pending=light pink, assigned=pink) in My Orders + Order Detail + invoice.
- **Booking placed / Saved dialogs:** custom themed modals (brown title, green OK) replacing native alerts.

### Fixed

- **DateOfBirthField wheel highlight:** now measured via onLayout instead of hardcoded offset (real-device drift).
- **Registration keyboard overlap** on Android (KeyboardAvoidingView padding on both platforms).
- **Provider/customer selfie & documents on web views** (avatar/selfie fallback, image previews, registration-type chips).
- **Storage path resolution** (`getStorageFilePath`/`getImagePath`): plain paths vs legacy `media/company-N` prefix → 403s fixed.
- **Provider documents tab crash** — missing `caregivers.documents.*` routes added.

## [1.10.0] — 2026-08-03

### Added

- **Customer identity verification & admin approval (mobile + backend + admin panel):**
  Service Seeker (customer) mobile signup is now a fully verified,
  admin-approved flow that mirrors the provider approval workflow.
  Previous behaviour returned an auth token immediately on signup —
  now every new customer sits in a "pending verification" state until
  an admin reviews their identity documents on the web panel.
  **Mobile:** `RegisterCustomerScreen.tsx` refactored into a 2-step
  wizard (Basic info → Identity documents). Step 2 collects
  optional NID number plus three required uploads — NID card front,
  NID card back, and a **live selfie** captured via
  `react-native-image-picker.launchCamera({ cameraType: 'front' })`
  through the shared `SelfieField` component. `SelfieField` presents
  an Alert chooser ("Take photo" / "Choose from gallery" / "Cancel")
  and gracefully falls back to the gallery on emulators or when
  `camera_unavailable` fires. Registration success routes to the
  existing `PendingVerification` screen (already used by providers).
  Payload posts as `multipart/form-data` with per-field 422 error
  routing back to the correct step. New EN + BN translations under
  `customerRegister.step.*`, `customerRegister.nidFrontUpload`,
  `customerRegister.nidBackUpload`, `customerRegister.errors.*`, plus
  camera permission strings (`register.selfie.perm*`, `common.allow`,
  `common.openSettings`).
  **Backend:** New migration
  `2026_08_02_204800_add_verification_fields_to_customers_table.php`
  adds `nid_number`, `selfie_path`, `is_verified`, `verified_at`,
  `verified_by`, `rejected_at`, `rejected_by`, `verification_notes`.
  Follow-up migration
  `2026_08_02_211000_split_nid_into_front_and_back_on_customers.php`
  splits the single `nid_path` column into `nid_front_path` +
  `nid_back_path` (with a safe data back-fill for any in-flight
  signups). `CustomerAuthController::register` now validates
  `nid_front` + `nid_back` + `selfie` as required files (jpg/png/pdf
  ≤ 5 MB), stores them under `storage/app/public/customers/{id}/
  documents/`, marks the account `status = 'inactive'` +
  `is_verified = false`, and returns a `pending_verification`
  envelope (no token). `CustomerAuthController::login` gates on
  `is_verified` and `rejected_at` so unapproved / rejected customers
  see actionable error messages instead of a silent 403.
  New `Customer` model helpers: `scopePendingMobileRegistrations`,
  `isVerified()`, `isRejected()`, plus `verifier()` / `rejecter()`
  belongsTo relations.
  **Admin panel:** New `PendingCustomerRegistrationController`
  (list / review / approve / reject) with 4 routes under
  `customers/pending-registrations`. Two new Inertia pages —
  `resources/js/pages/customers/pending/index.tsx` (inbox with
  selfie thumbnails + relative time) and `pages/customers/pending/
  review.tsx` (side-by-side NID front + back preview panels, selfie,
  contact details, Approve button + Reject dialog with reason). New
  "Pending Customer Registration" link in the app sidebar, gated by
  the `manage-customer` permission for parity with the existing
  "Pending Registration" (caregiver) link.
- **Live selfie capture during provider registration:** `SelfieField`
  now defaults to the front camera via `launchCamera({ cameraType:
  'front' })` instead of only opening the gallery. Added
  Android runtime `CAMERA` permission handling with `PermissionsAndroid`
  (includes "Open Settings" alert when permanently denied) and a
  camera-unavailable fallback to `launchImageLibrary`. Declared
  `android.permission.CAMERA` plus `uses-feature` (camera, front,
  autofocus — all `required="false"`) in `AndroidManifest.xml`.
  Added `NSCameraUsageDescription` + `NSPhotoLibraryUsageDescription`
  to `ios/GhoreShebaMobile/Info.plist` (missing keys previously
  crashed the iOS app when the camera / gallery picker launched).

### Changed

- **Customer login screen helper copy:** `customerRegisterHelper`
  (EN + BN) now describes the NID + live-selfie + admin-approval
  flow so users know what to expect before tapping "Create account".
- **Mobile app version:** Bumped `package.json` to `1.10.0` and
  Android `versionCode 13` / `versionName "1.10.0"`.

### Added — Unreleased items rolled into 1.10.0

- **Provider "Registration types" multi-select (mobile + backend):**
  Providers must now pick **one or more** service capabilities at
  signup — Patient Attendant / Health Messenger, Caregiver, Baby
  Caregiver, Nursing, Cleaning, Event Management, Digital Marketing,
  Website Development, Rent a Car, AC Service, Plumber, Electric
  Work, or Others. Field is positioned right after the Phone input
  in step 1 (per client preference), so capability comes before
  credentials.
  **Mobile:** new `RegistrationTypeField` bottom-sheet component
  with checkboxes and a "Done (N)" primary button. Selection stays
  live even if the user dismisses via backdrop tap. Trigger button
  shows "Nursing" for a single pick or "Nursing +2 more" for a
  larger set. Ordering is stable (whitelist-order, not tap-order),
  so the summary line reads the same way in the review step.
  Sibling-not-nested backdrop (like `DateOfBirthField`) so finger
  scrolls don't get eaten on Samsung / Xiaomi Android builds. Shared
  `PROVIDER_REGISTRATION_TYPES` whitelist in
  `src/features/auth/lib/registrationTypes.ts` mirrors the backend
  keys exactly. New `register.basic.registrationType` +
  `providerRegisterTypes.*` translations in EN + BN, plus a
  `register.errorRegistrationTypeRequired` guard so the user can't
  advance past step 1 with zero selections. Multipart payload sends
  each pick as a repeated `registration_types[]` entry.
  **Backend:** new nullable `registration_types` **JSON** column on
  `employees` (`2026_07_30_170500_add_registration_type_to_employees_
  table.php`), Eloquent `array` cast so callers can `foreach` without
  decoding by hand, matching whitelist in `config/ghore_sheba.php`
  (`provider_registration_types`), plus
  `required|array|min:1` + `registration_types.*` = `string|distinct|in:*`
  rules in `ProviderRegistrationController::register`. Whitelist
  keys are stable snake_case so labels can be renamed without
  invalidating stored rows. Admin panel display work is out of scope
  for this change and will follow in a separate PR.
- **Customer self-registration:** New Service Seeker registration
  screen at `src/features/auth/screens/RegisterCustomerScreen.tsx`
  reachable from the "Get Service" tab on the login screen via a new
  "New customer? Click here to register" CTA. The screen collects
  the minimum viable payload — full name, phone (Bangladeshi format
  validation: `01[3-9]\d{8}`), password + confirmation — and posts
  to `POST /api/customer/register` (backend endpoint already
  existed via `CustomerAuthController::register`). Success response
  contains a Sanctum token; `AuthContext.registerCustomer` runs it
  through the same `applyLoginResponse` guard used for logins so the
  user is signed in and dropped on the Customer tabs without an OTP
  or admin-approval step. Laravel 422 field errors are unpacked into
  per-`Input` inline messages (unique-phone violations show right
  under the phone field). Fully translated in EN + BN under the
  `customerRegister` namespace, and `AuthStackParamList` gains a
  new `RegisterCustomer: undefined` route. No backend changes needed.

### Changed

- **Date of birth picker (registration):** Replaced the native
  Material calendar dialog (`@react-native-community/datetimepicker`)
  with a custom three-wheel Day / Month / Year bottom-sheet in
  `src/features/auth/components/DateOfBirthField.tsx`. The native
  dialog anchored on *today*, so a 40-year-old had to tap the "‹"
  arrow ~500 times or fumble with the year-list overlay to reach
  their birth year — unusable in practice, and client feedback said
  as much. The new picker lets users spin straight to the correct
  year (list is sorted newest-first), auto-clamps day count when the
  month changes (Feb 29 in non-leap years, 31 → 30 in April, etc.),
  and refuses to commit a future date. UI is fully themed from the
  JS palette so no OEM tint bleeds through. Value contract is
  unchanged (still ISO `YYYY-MM-DD` in, `''` when cleared).

### Fixed

- **Date picker theme (Android):** The native Material date-picker
  dialog opened by `@react-native-community/datetimepicker` (used by
  `DateOfBirthField` and `DateTimeField`) rendered with the OEM's
  default accent — teal on stock Material, green on Samsung One UI /
  Xiaomi MIUI — which clashed hard with the app's pink brand.
  Added `AppDatePickerDialog`, `AppTimePickerDialog`, and
  `AppDatePicker` styles in `android/app/src/main/res/values/styles.xml`
  and wired them into `AppTheme` via `android:datePickerDialogTheme`,
  `android:timePickerDialogTheme`, and `android:datePickerStyle`. The
  brand palette is mirrored into `<color name="brand_primary">` etc. so
  the selected-day pill, the year highlight, the OK / CANCEL text, and
  the header bar all pick up the same `#EB1C66` / `#50001A` as the JS
  theme. **Requires a native rebuild** to take effect (`npx react-native
  run-android` — a fast-refresh reload alone won't re-inflate the theme).
- **Input caret visibility (Android):** The email / phone field on the
  login screen looked "un-focused" on some Samsung One UI and Xiaomi
  MIUI builds because the default caret rendered as transparent when
  the parent view had a themed background and `keyboardType` was
  `email-address`. The password field escaped the bug because Android
  draws its own caret in `secureTextEntry` mode. The shared `Input`
  component now sets `cursorColor` and `selectionColor` explicitly
  from the theme accent, and its internal `onFocus` / `onBlur`
  wrappers are placed **after** the caller-props spread so a caller
  passing their own `onFocus` (e.g. LoginScreen's ScrollView nudge)
  no longer clobbers focus-state tracking.
- **Review form (customer):** The comment `Input` inside the
  `ReviewForm` bottom-sheet could be fully hidden behind the software
  keyboard on some Android devices (soft-input mode `adjustResize` does
  not reach content rendered inside a React Native `Modal`). Switched
  the `KeyboardAvoidingView` to `behavior="height"` on Android, gave the
  wrapper a real `flex: 1`, and made the sheet body scrollable so the
  focused field is always reachable above the keyboard.
- **Auth (mobile scope):** Company / admin / staff accounts could
  previously sign in through the Provider tab because `/auth/login`
  serves every staff role. On success the app fell through to a
  `MainTabNavigator` fallback and rendered the retired company
  dashboard (Service Partners, Service Requests, Caregivers, …).
  `AuthContext` now rejects any login response whose `user_kind` is
  not `customer` or `provider` (throwing `UnsupportedUserKindError`),
  clears the token, and best-effort revokes it server-side. The same
  guard runs on session bootstrap so a leftover staff token from an
  older build cannot resume. The `MainTabNavigator` fallback route
  was removed from `AppNavigator`, and `LoginScreen` surfaces a
  translated "use the web admin panel instead" message
  (`login.adminAccountNotAllowed`, EN + BN).

## [1.6.0] — 2026-07-25

### Added

- **Reviews & ratings (two-way):** After a service request is `completed`,
  both the customer and the provider can rate the other party 1–5 stars
  with an optional comment (≤ 500 chars).
  - New feature module `src/features/reviews/` (api + hooks + components).
  - `StarRating` (controlled, interactive or read-only),
    `ReviewSummaryBadge` (average + total), and `ReviewForm` (bottom-sheet
    modal) — all theme-aware, no icon-library dependency.
  - Customer flow: `OrderDetailScreen` shows either the review the
    customer already left or a **Rate this service** CTA that opens the
    modal.
  - Provider flow: `CompleteTaskScreen` gained an optional star row +
    comment; rating stays at 0 to skip. Review submission is a
    non-blocking side effect of task completion so a review failure
    never prevents the task from being marked done.
  - Provider profile (`ProviderProfileScreen`) now renders the average
    rating + total in the hero and a paginated **REVIEWS** card.
  - EN + BN translations added under a new `reviews` key.
  - Backend contract documented in `ARCHITECTURE.md` (`/reviews`,
    `/reviews/mine/service-requests/:id`, `/providers/:id/reviews`,
    `/providers/:id/reviews/summary`). Admin moderation view is documented
    to live in the separate `ghoreseba-admin` web repo.
  - 13 new unit tests covering validator boundaries, envelope
    normalization, and error propagation for `reviewsApi`.

## [1.4.0] — 2026-07-23

### Changed

- **Theme:** Removed dark mode entirely — the app is now light-only across JS and native (Android `AppTheme` uses `Theme.AppCompat.Light.NoActionBar` + `forceDarkAllowed=false`; iOS `Info.plist` sets `UIUserInterfaceStyle=Light`). The theme picker was removed from both customer and provider Settings screens.
- **Login screen:** Made the layout responsive so the sign-in form is no longer clipped by the on-screen keyboard on compact devices (~5.5"–6" phones). Enabled `KeyboardAvoidingView` on Android with `behavior="height"`, added `keyboardDismissMode="on-drag"`, and shrink the hero (logo/top padding) on viewports shorter than 720dp.
- **Order details:** Redesigned the Schedule section — dates now render as e.g. "Wed, 22 Jul 2026" and times as "12:30 PM" (locale-aware for English/Bengali) in a two-column STARTS / ENDS layout with a duration pill. Replaces the previous raw `YYYY-MM-DD • HH:mm:ss` strings.
- **Branding:** Login/splash footer year updated to "EST. 2026" / "২০২৬".

### Fixed

- Support dialog on provider Settings now shows the correct admin email (`admin@ghoreseba.com`).

### Added

- **Docs:** Professional `README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, `LICENSE`, `.editorconfig`.
- **UI/UX:** Full design token system (`spacing`, `radius`, `typography`, `elevation`), light + dark palettes, `ThemeProvider`, `useTheme()`, dark mode toggle in Profile.
- **UI primitives:** `Card`, `Screen`, `ThemedStatusBar` in `@shared/components`.
- **Security:** Client-side login rate limiter, redacting logger, Android network security config + data extraction rules, iOS ATS exception domains, ProGuard rules.
- **Architecture:** Feature-first folder layout (`src/features/*`, `src/shared/*`, `src/app/*`), typed navigation param lists, root-stable `NavigationContainer`.
- **API:** Environment-driven Axios client, request IDs, typed `NormalizedApiError`, session-expired event bus, TanStack Query default retry policy.
- **Testing:** `ErrorBoundary`, tests for rate limiter, logger redaction, and shared utilities.

### Changed

- Upgraded `Button`, `Input`, `SearchBar`, `EmptyState`, `ErrorState`, `LoadingSpinner`, `PaginatedList` to be theme-aware.
- Login screen redesigned with hero, error banner, autofill hints.
- Dashboard redesigned with personalized greeting, iconized tiles.
- Profile redesigned with identity card, theme picker, log-out CTA.
- Partners list redesigned with contact/clinic cards.
- Removed all `any` types; enabled TypeScript strict mode.

### Fixed

- `NavigationContainer` no longer unmounts on auth change (nav state persists).
- Auth context bootstrap effect no longer races on unmount.
- Removed obsolete `useColorScheme()` unused variable from `App.tsx`.
- Removed inline styles flagged by `react-native/no-inline-styles`.

## [0.0.1] — Initial

- Initial scaffold with Login, Dashboard, Profile, and Hospital/Clinic partner list screens.
