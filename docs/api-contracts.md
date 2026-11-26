# API Contracts

> Status: **PROPOSED — awaiting approval.**
> This is the single agreed list of endpoints. Codex and Claude must both follow it.
> Changing an endpoint means updating this file **in the same commit**.

## 1. Conventions

- Base path: `/api/v1`
- JSON only. Field names use `snake_case`.
- Times are ISO-8601 UTC (`2026-11-02T08:30:00Z`). Distances are in **metres** (integers).
- **Pagination:** `?page=1&page_size=20` (`page_size` max 50). The response looks like this:
  ```json
  { "count": 134, "page": 1, "page_size": 20, "results": [ ... ] }
  ```
- **Errors** follow RFC 9457 "problem details", and never include stack traces or SQL:
  ```json
  { "type": "validation_error", "title": "Invalid request", "status": 400,
    "errors": { "radius_m": ["Must be at most 50000."] } }
  ```
- **Authentication:** an HttpOnly session cookie. Any request that changes data (POST, PATCH, DELETE) must send the `X-CSRFToken` header.
- **Rate limiting:** `429 Too Many Requests` with a `Retry-After` header.
- Unknown JSON fields in request bodies return a **400 error** (they are rejected, not silently ignored).

### The shared `verification` object (included in every transport record)
```json
"verification": {
  "status": "verified",
  "status_label": "Verified by RankUp",
  "source": { "name": "Field survey, Oct 2026", "kind": "field_survey", "url": null },
  "last_verified_at": "2026-10-14T00:00:00Z",
  "is_stale": false,
  "is_dev_fixture": false
}
```

## 2. Public endpoints (no account needed)

| Method & path | Purpose | Key parameters |
|---|---|---|
| `GET /categories` | Transport categories and their icons | — |
| `GET /places/nearby` | Places near a point, sorted by distance | `lat`, `lng` (required, limited to Southern Africa bounds), `radius_m` (default 5000, **max 50000**), `categories` (comma list), `page` |
| `GET /places/search` | Search places by name, alias or area | `q` (2–100 chars), optional `lat`/`lng` to sort by distance, `categories`, `radius_m` |
| `GET /places/{id}` | Place detail | — |
| `GET /places/{id}/routes` | Routes starting at this rank | — |
| `GET /areas/search` | Autocomplete for suburbs, townships and landmarks (our own table) | `q` |
| `POST /assistant/chat` | Assistant (features/16, D20): `{messages: [{role, content}], origin?: {lat, lng}}` → `{reply, places: [{id, name}]}`. ≤ 12 messages × 1000 chars; 30/min (no-AI mode) or 10/min (AI mode); `503 assistant_unavailable` if the AI service fails | body |
| `GET /assistant/status` | `{mode: "basic"|"ai"}`: whether answers come from the no-AI mode or Claude (the chat's privacy note depends on it) | — |
| `GET /geocode/reverse` | Street address at a point ("You're near …"; features/11). Point in Southern Africa; 10/min; `503 address_unavailable` if the address service is busy or down | `lat`, `lng` |
| `GET /directions/walking` | Walking route between two points (D19, features/15). Points in Southern Africa, ≤ 20 km apart; 20/min; `503 directions_unavailable` if the routing service fails | `from_lat`, `from_lng`, `to_lat`, `to_lng` |
| `GET /geocode` | Free-text address → coordinates (backend calls the provider) | `q` |
| `GET /routes/search` | Taxi routes to a destination, verified first, then closest rank (features/04). Each route has `origin` (rank), `destination_label`, `passenger_instructions`, `distance_m` (to the rank, if a start point was sent), `note` ("Routes can change…"), `fare` (newest approved fare `{amount, reported_on, source, status_label}` or null, D25) and `verification`. Max 50 | `to_q` (2–100 chars, required); optional `from_lat`+`from_lng` and `radius_m` (500–20000, default 3000). *Built 2026-11-12; `from_area_id`/`to_area_id` not built yet* |
| `GET /routes/{id}` | Route detail including variations and stops | — |
| `GET /signals/gestures` | All gesture shapes (for the visual guide) | — |
| `GET /signals/guides` | Signal guides for a journey | `from_area_id`, `to_area_id`, or `route_id` |
| `GET /signals/guides/{id}` | Guide detail | — |
| `GET /pickup-notices` | E-hailing pickup information: `notice_type` + `notice_type_label` (badge text), `title`, `description`, `alternative_pickup`, `place {id,name}`, `location`, `services`, `reported_at`, `expires_at`, `distance_m`, `verification`. Expired notices are never returned. Max 50 | `lat`+`lng`+`radius_m` (default 10000) **or** `area_id`; `service`; `type` |
| `GET /ehailing-services` | `[{code, name}]` for the service filter *(added 2026-11-12)* | — |
| `GET /pickup-notices/{id}` | Notice detail | — |
| `GET /safety/notices` | Current safety notices, warnings first; `location` is coarsened (~200 m) | `area_id` or `lat`/`lng`/`radius_m` (default 20000) |
| `GET /safety/emergency-contacts` | Emergency numbers with `source` and `last_verified_at` | — |
| `POST /reports` | Submit a report (see D8 for anonymous reports). Safety types without an account → `401` with `type: "sign_in_required"` | body below |
| `GET /alerts` | Live community alerts (features/17, D21), closest first, max 100: `alert_type`, `alert_type_label`, `location` (rounded ~200 m), `reported_at`, `last_confirmed_at`, `expires_at`, `still_there_count`, `gone_count`, `status_label`, `distance_m` | `lat`, `lng` (required), `radius_m` (500–50000, default 10000) |
| `POST /alerts` | Report a live alert `{alert_type, location: {lat, lng}}`. No free text. `201 {created: true, alert}`, or `200 {created: false, alert}` when it confirmed the same type within 500 m | body |
| `POST /alerts/{id}/votes` | `{vote: "still_there"|"gone"}`, one per person per alert (changeable) → the updated alert | body |
| `GET /alerts/types` | `[{code, label}]`: the fixed list of alert types | — |
| `GET /fares` | Current official fare tables (features/19): `operator`, `product`, `effective_from`, `rules`, `source`, `stations`, `fares[{from_label, to_label, peak, off_peak}]`. Open even when `SIGN_IN_REQUIRED` is on | — |
| `GET /fares/taxi` | Approved minibus-taxi fares (D25), newest per rank and destination: `origin {id, name}`, `destination_label`, `amount`, `reported_on`, `source`, `status_label` | `q` (destination), `origin_place_id` |
| `POST /fares/taxi` | A fare you paid `{origin_place_id, destination, amount}` → `201 {id, review_status: "pending", detail}`. Not shown until a moderator approves it. Amount R1–R2 000; taxi ranks only; 5 per day per IP | body |
| `GET /share/{token}` | View a trip share *(later phase)* | — |

### Example: `GET /places/nearby?lat=-26.2041&lng=28.0473&radius_m=5000&categories=taxi_rank`
```json
{
  "count": 2, "page": 1, "page_size": 20,
  "results": [{
    "id": "3f6c…",
    "name": "Example Rank (TEST DATA)",
    "category": { "code": "taxi_rank", "name": "Taxi rank", "icon_key": "taxi_rank" },
    "area": { "id": "a1…", "name": "Johannesburg CBD" },
    "address_text": "…",
    "location": { "lat": -26.20, "lng": 28.04 },
    "distance_m": 640,
    "status": "active",
    "verification": { "status": "verified", "is_dev_fixture": true, "...": "..." }
  }]
}
```
`location` is **`null`** for a place we know exists but haven't mapped yet (a *placeholder*). Such places are returned by `/places/search` (after the mapped ones, with `distance_m: null`) and `/places/{id}`, but **never** by `/places/nearby`. Clients must not offer directions or a map pin for them.

### Example: `POST /reports`
```json
{
  "report_type": "wrong_route_info",
  "target_type": "route",
  "target_id": "9b2…",
  "description": "This taxi no longer stops at …",
  "location": { "lat": -26.19, "lng": 28.03 }
}
```
Response `201`: `{ "id": "…", "status": "submitted" }`. The report is **not** published.

## 3. Authentication endpoints

| Method & path | Purpose |
|---|---|
| `GET /auth/csrf` | Sets the CSRF cookie |
| `POST /auth/register` | `{email, password, display_name?}` → always the same response (prevents email enumeration) |
| `POST /auth/verify-email` | `{token}` |
| `POST /auth/verify-email/resend` | Signed in: send a new confirmation link *(added 2026-11-26)* |
| `POST /auth/login` | `{email, password}` → `200 {mfa_required: true}` for staff, otherwise a session |
| `POST /auth/mfa/verify` | `{code}` or `{recovery_code}` |
| `POST /auth/mfa/setup` / `POST /auth/mfa/confirm` | TOTP enrolment (required for moderators and admins) |
| `POST /auth/logout` | Ends the current session |
| `POST /auth/password-reset/request` | `{email}` → always `202`, whether or not the email exists |
| `POST /auth/password-reset/confirm` | `{token, new_password}` → revokes all of the user's sessions |
| `GET /auth/session` | The current user (`id`, `email`, `display_name`, `role`, `email_verified`, `mfa_enabled`, `mfa_verified`) or `401` |

*Built 2026-11-26 (features/09, D24).* `POST /auth/register` and `POST /auth/password-reset/request` answer `202` with the same message whether or not the email exists. Failed login: `401` "Invalid email or password." `POST /auth/mfa/setup` returns `{secret, otpauth_url}`; `/auth/mfa/confirm` returns `{recovery_codes}` once. **Access switch:** with `SIGN_IN_REQUIRED=true`, `/routes/*`, `/pickup-notices*`, `/ehailing-services`, `/alerts*`, `/assistant/chat` and `/directions/walking` return `401` when signed out.

## 4. "Me" endpoints (logged-in user, only ever their own data)

| Method & path | Purpose |
|---|---|
| `GET/PATCH /me` | Profile (only `display_name` can be changed. `email` and `role` cannot be changed here.) |
| `POST /me/change-password` | `{current_password, new_password}` |
| `DELETE /me` | Delete account (needs the password) |
| `GET /me/export` | Download my data (POPIA access request) |
| `GET /me/sessions` / `DELETE /me/sessions/{id}` / `DELETE /me/sessions` | List and revoke sessions |
| `GET /me/reports` | My report history (status only, no moderator notes) |
| `GET/POST /me/saved-places`, `PATCH/DELETE /me/saved-places/{id}` | Saved places and destinations |
| `…/me/trip-shares` *(later phase)* | Create, list and revoke trip shares |

**IDOR rule:** every `/me/*` query is filtered by `user = request.user` inside the selector. An ID belonging to someone else returns `404` (not `403`), so the API does not even confirm that it exists.

## 5. Staff endpoints (`/api/v1/admin/...`)

All of these need a logged-in **moderator or admin with MFA completed in this session**.

| Resource | Endpoints | Moderator | Admin |
|---|---|---|---|
| Reports | `GET /admin/reports?status=` (paged), `GET /admin/reports/{id}`, `POST /admin/reports/{id}/transition` `{to_status, note, duplicate_of?}` → `409` if not allowed | ✅ | ✅ |
| Live alerts *(added 2026-11-26)* | `GET /admin/alerts` (last 24 h), `POST /admin/alerts/{id}/hide` `{reason}` | ✅ | ✅ |
| Taxi fares *(added 2026-11-26, D25)* | `GET /admin/taxi-fares?status=pending`, `POST /admin/taxi-fares/{id}/review` `{decision: approve\|reject, note}` → `409` if already reviewed | ✅ | ✅ |
| Pickup notices | CRUD + `POST …/{id}/verify` | ✅ | ✅ |
| Safety notices | *Built:* `GET/POST /admin/safety-notices` (publish with `source_name`, optional `source_url`, `lat`/`lng`, `valid_until`), `POST /admin/safety-notices/{id}/unpublish` | ✅ | ✅ |
| Places | CRUD + verify | edit, verify | ✅ |
| Routes / variations / stops | CRUD + verify | edit, verify | ✅ |
| Signal guides and gestures | CRUD + verify | edit only | ✅ (verify and publish) |
| Mark anything as `official` | — | ❌ | ✅ |
| Categories, data sources, emergency contacts, operators, areas | CRUD | ❌ | ✅ |
| Users | `GET /admin/users`, `PATCH /admin/users/{id}` `{role, is_active}` | ❌ | ✅ (cannot change their own role) |
| Audit log | `GET /admin/audit-log` | own actions | ✅ all |
| Stats | `GET /admin/stats` | ✅ | ✅ |
| Dev data | `POST /admin/dev/load-fixtures` | **dev environment only** | **dev environment only** |

(The exact moderator/admin split is decision D6.)

## 6. Rate limits (initial values, configurable)

| Endpoint | Limit |
|---|---|
| `POST /auth/login` | 5 per minute per IP+email, 20 per hour per IP; progressive delay after failures |
| `POST /auth/register` | 5 per hour per IP |
| `POST /auth/password-reset/request` | 3 per hour per email, 10 per hour per IP |
| `POST /auth/mfa/verify` | 5 per 5 minutes per session |
| `POST /reports` | 10 per day per user; 3 per day per IP if anonymous |
| `GET /places/*`, `/routes/*`, `/signals/*` | 60 per minute per IP |
| `GET /geocode` | 10 per minute per IP (protects the external provider) |
| `POST /alerts` | 5 per hour per IP |
| `POST /alerts/{id}/votes` | 30 per hour per IP |
| Everything else | 120 per minute per IP |

Maximum request body: **64 KB** (no file uploads in v1; see D9).
