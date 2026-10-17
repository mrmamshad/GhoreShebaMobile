# Architecture

This document explains how the GhoreSheba Mobile codebase is organized and why. Read this before adding a new feature.

## High-level Goals

1. **Feature-first** — code that changes together lives together.
2. **Shared layer** — cross-cutting concerns (API, theme, primitives, hooks, utils) never depend on features.
3. **App layer** — providers and navigation wire everything together; they never own domain logic.
4. **Legacy compatibility** — older paths (`src/api`, `src/context`, `src/screens`, `src/components/common`, `src/theme.ts`) remain as thin re-exports while migration completes.

## Layer Map

```
App.tsx
  └── src/app/providers/AppProviders
        └── SafeAreaProvider
              └── ThemeProvider           (@shared/theme)
                    └── QueryClientProvider (@tanstack/react-query)
                          └── AuthProvider (@features/auth)
                                └── AppNavigator (@navigation)
```

## Alias Map

| Alias         | Path             | Notes                                       |
| ------------- | ---------------- | ------------------------------------------- |
| `@app/*`      | `src/app/*`      | App shell (providers, root helpers)         |
| `@app-config` | `src/config`     | Env + constants                             |
| `@api`        | `src/api`        | Legacy API modules (compat)                 |
| `@components/*`| `src/components/*` | Legacy components (compat)                |
| `@context/*` | `src/context/*` | Legacy contexts (compat)                     |
| `@features/*` | `src/features/*` | Feature modules — this is where new work goes |
| `@navigation/*` | `src/navigation/*` | Typed navigators + param lists            |
| `@screens/*`  | `src/screens/*`  | Legacy screens (compat)                     |
| `@shared/*`   | `src/shared/*`   | Cross-cutting layer                         |
| `@theme`      | `src/theme`      | Legacy palette shim → resolves to light theme |
| `@app-types/*`| `src/types/*`    | Shared response/type contracts              |

## Feature Module Shape

Every feature under `src/features/<name>/` follows the same shape:

```
features/<name>/
  api/       # feature-scoped API wrappers
  hooks/     # TanStack Query / composable hooks
  screens/   # UI entry points
  context/   # optional — feature-scoped provider(s)
  index.ts   # barrel — the only file external code should import from
```

## Shared Layer

`src/shared/` is the design + platform toolkit for the whole app.

- `shared/api` — Axios client, typed error normalizer, token storage, session events
- `shared/components` — reusable primitives (Button, Card, Screen, Input, EmptyState, etc.)
- `shared/hooks` — `useDebouncedValue`, and future generic hooks
- `shared/lib` — logger with redaction, rate limiter, validators
- `shared/theme` — design tokens, light/dark palettes, `ThemeProvider`, `useTheme()`
- `shared/types` — shared API envelope types

**Rule:** `shared/*` never imports from `features/*`.

## Navigation

- Root stack (`RootNavigatorParamList`) switches between `Auth` and `Main` based on `useAuth().isAuthenticated`.
- `NavigationContainer` sits at the root — nav state persists across auth changes.
- Every navigator uses a typed `ParamList` in `src/navigation/types.ts`.

## Data Flow (Example: Partners List)

```
HospitalClinicListScreen
  → useHospitalClinics()             (features/partners/hooks)
      → hospitalClinicsApi.list()    (features/partners/api → wraps @api/hospitalClinics)
          → client.get('/hospital-clinics')   (@api/client → env.apiBaseUrl)
```

- Search string is debounced via `useDebouncedValue`.
- Errors normalized via `normalizeApiError` and surfaced as strings by `getApiErrorMessage`.
- 401 responses emit `SessionExpired` — cleared from Auth state + Query cache.

## Testing Strategy

- Unit tests in `__tests__/**/*.test.ts(x)` mirror the source tree.
- Prefer **shared/lib** and **hooks** for coverage — they’re pure logic and highest ROI.
- Component tests use `react-test-renderer` and the RN Jest preset.

## When to Add Something to Shared vs Feature

| Question | Answer |
| -------- | ------ |
| Does more than one feature use it? | shared |
| Only one feature uses it? | feature |
| Domain-specific vocabulary? | feature |
| UI primitive / util / theme / API plumbing? | shared |

## Reviews & Ratings (v1.6.0)

Two-way review system: after a service request reaches `completed`, both
parties (seeker and provider) can rate each other 1–5 stars with an
optional comment. Each side sees the other's reviews on the counterparty
profile screen.

### Mobile module

Lives under `src/features/reviews/`:

```
features/reviews/
  api/reviewsApi.ts        # types, validators, HTTP calls
  hooks/useReviews.ts      # TanStack Query hooks + query keys
  components/
    StarRating.tsx         # controlled 1–5 star row (input or read-only)
    ReviewSummaryBadge.tsx # "★★★★☆ 4.3 (127)" chip
    ReviewForm.tsx         # bottom-sheet modal for submitting
  index.ts                 # barrel
```

Integration points:

| Screen                              | Behavior                                                   |
| ----------------------------------- | ---------------------------------------------------------- |
| `customer/OrderDetailScreen`        | After `status === 'completed'` shows either the customer's already-submitted review or a **Rate this service** button opening `ReviewForm`. |
| `customer/ProviderProfileScreen`    | Hero shows `ReviewSummaryBadge` (average + count); a **REVIEWS** card lists the 10 most recent reviews the provider has received. |
| `provider/CompleteTaskScreen`       | Optional star row + comment. Rating stays at 0 → no review is sent; on tap of Confirm we complete the task first, then fire the review as a non-blocking side effect. |

### Backend contract (Laravel side, to build)

Client expects these routes to exist under the versioned API base:

| Method | Path                                                     | Purpose                                                   |
| ------ | -------------------------------------------------------- | --------------------------------------------------------- |
| GET    | `/reviews/mine/service-requests/{id}`                    | Fetch the caller's own review for a request (`null` if none). |
| POST   | `/reviews`                                               | `{ service_request_id, rating (1..5), comment? }`. The backend infers `author_role` from the auth token and rejects duplicates. |
| GET    | `/providers/{id}/reviews?page=&per_page=`                | Paginated reviews received by a provider (customer-authored). |
| GET    | `/providers/{id}/reviews/summary`                        | `{ average, total, breakdown: {1..5} }`. |

Rules the backend enforces:

1. `service_request.status === 'completed'` is required.
2. Author must be one of the two parties on the request.
3. One review per (author, service_request). Editing is out of scope for v1.
4. `rating` is an integer 1..5; `comment` ≤ 500 chars.

### Admin web page (separate `ghoreseba-admin` repo)

Not part of this mobile repo — the admin dashboard is a Laravel/Livewire
web app. The reviews view there consumes the same DB tables and exposes:

- **Reviews table** — filterable by `author_role` (customer|provider),
  service package, provider, date range, rating.
- **Row detail drawer** — full comment, both parties, linked service
  request, moderation actions (hide/unhide, delete).
- **Provider leaderboard** — average rating + total count per provider,
  sortable, exportable as CSV.
- **Customer sentiment card** — average rating providers gave each
  customer, used to flag repeat difficult clients.

Admins never write reviews themselves — they only moderate.

## Adding a New Feature — Checklist

1. Create `src/features/<name>/{api,hooks,screens}/`.
2. Add a barrel `index.ts` exporting the public surface.
3. Register any screens in the appropriate navigator (typed).
4. If it needs a preference (theme etc.), consume `useTheme()` from `@shared/theme`.
5. Wrap API calls in feature hooks — never call Axios from a screen.
6. Add tests under `__tests__/features/<name>/`.
7. Update `CHANGELOG.md`.
