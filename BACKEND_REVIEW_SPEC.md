# Service Reviews — Backend Contract & Admin Panel Reference

Backend implementation location: `/home/mamshad/Projects/ghore-sheba` (Laravel + Inertia/React).

This document mirrors what has already been implemented on the backend so the mobile app team has a single point of truth. Update this file whenever the API contract changes.

---

## 1. Data model

Table: `service_reviews` (migration file: `database/migrations/field_ops/service_requests/2026_07_25_202500_create_service_reviews_table.php`).

| Column                | Type             | Notes                                                              |
| --------------------- | ---------------- | ------------------------------------------------------------------ |
| `id`                  | bigint PK        |                                                                    |
| `service_request_id`  | bigint FK        | Cascade delete with the service request.                           |
| `author_role`         | enum             | `customer` \| `provider`. Written by backend, never trusted from client. |
| `author_id`           | bigint           | `customers.id` when role is `customer`, `users.id` when `provider`. |
| `subject_role`        | enum             | The *other* party's role.                                          |
| `subject_id`          | bigint           | The other party's id.                                              |
| `rating`              | tinyint unsigned | Integer 1..5.                                                       |
| `comment`             | text nullable    | Max 500 chars (application-level).                                 |
| `is_hidden`           | boolean          | Admin moderation flag; hidden rows do not appear in mobile lists.  |
| `moderation_note`     | text nullable    | Free-form admin memo.                                              |
| `created_at`          | datetime         |                                                                    |
| `updated_at`          | datetime         |                                                                    |

Unique index: `(service_request_id, author_role)` — one review per side per request.
Extra indexes: `(subject_role, subject_id)`, `(author_role, author_id)`, `rating`.

Eloquent model: `App\Models\ServiceReview`. Exposes `author` and `subject` accessors that resolve to the right Customer/User row.

---

## 2. Mobile API endpoints

All are prefixed with `/api`. Envelope: `{ success, message?, data }`. Errors: `{ success: false, message, errors? }` with matching HTTP status.

| Method | Path                                                     | Auth        | Purpose                                                                                     |
| ------ | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------- |
| GET    | `/reviews/mine/service-requests/{serviceRequestId}`      | Sanctum     | Fetch the caller's own review for a request. `data` is either a review or `null`.           |
| POST   | `/reviews`                                               | Sanctum     | Create a review. Body: `{ service_request_id, rating (1..5), comment? }`.                    |
| GET    | `/providers/{providerId}/reviews?page=&per_page=`        | Public      | Paginated visible reviews received by a provider.                                           |
| GET    | `/providers/{providerId}/reviews/summary`                | Public      | Aggregate `{ average, total, breakdown: {1..5} }`.                                          |

### Rules enforced server-side

1. Caller identity resolved from token; body **cannot** override `author_role` / `author_id`.
2. `service_request.status` must equal `'completed'` for `POST /reviews`.
3. Caller must be one of the two parties on the request; otherwise 403.
4. Duplicate (same author on same request) → 409.
5. Provider users are limited to `type ∈ { caregiver, health_messenger }`.
6. `per_page` is clamped to 1..50.

### Response shape (Review)

```json
{
  "id": 12,
  "service_request_id": 442,
  "service_package_name": "24-hour nursing",
  "rating": 5,
  "comment": "Very caring nurse",
  "author":  { "id": 17, "name": "Rahim", "avatar": null, "role": "customer" },
  "subject": { "id":  9, "name": "Ayesha",                 "role": "provider" },
  "created_at": "2026-07-25T18:03:11+00:00",
  "updated_at": "2026-07-25T18:03:11+00:00"
}
```

### Response shape (Summary)

```json
{
  "average": 4.3,
  "total":   127,
  "breakdown": { "1": 2, "2": 5, "3": 10, "4": 40, "5": 70 }
}
```

Mobile controller: `App\Http\Controllers\Api\ReviewController`.

---

## 3. Admin panel

- **Sidebar entry:** "Service Reviews" (under HR Management group, after "Service Seeker"), icon `Star`, permission `manage-service-review`.
- **Route names:**
  - `service-reviews.index`   — `GET /service-reviews`
  - `service-reviews.show`    — `GET /service-reviews/{id}` (JSON)
  - `service-reviews.moderate`— `PATCH /service-reviews/{id}/moderate` (`{ hide, moderation_note? }`)
  - `service-reviews.destroy` — `DELETE /service-reviews/{id}`
- **React page:** `resources/js/pages/ServiceReview/Index.tsx`
- **Admin controller:** `App\Http\Controllers\ServiceReviewController`

### Admin UX

- KPI row: total, average rating, seekers-authored count, providers-authored count.
- Filters: search comment, reviewer role, star rating, date range, hidden-only.
- Row actions: **View** (detail dialog with full comment + moderation note), **Hide / Restore** (toggle + optional note), **Delete**.
- Admins never write reviews — the mobile app is the only writer.

---

## 4. Permissions (Spatie)

Seeded by `Database\Seeders\ServiceReviewModuleSeeder`:

- `manage-service-review` — full access (default sidebar gate)
- `view-service-review`
- `moderate-service-review`
- `delete-service-review`

Assigned by default to roles `superadmin` and `company`.

Run once per environment:

```bash
php artisan db:seed --class=ServiceReviewModuleSeeder --force
```

---

## 5. Client integration (this repo)

See `ARCHITECTURE.md` → **Reviews & Ratings (v1.6.0)** for the mobile side. Client module is `src/features/reviews/`.

Query keys (`reviewQueryKeys`):

- `['reviews']`
- `['reviews', 'mine', 'request', id]`
- `['reviews', 'provider', id, params]`
- `['reviews', 'provider', id, 'summary']`

Any mutation that could change ratings should call `queryClient.invalidateQueries({ queryKey: reviewQueryKeys.all })`.
