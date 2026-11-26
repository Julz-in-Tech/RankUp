# 10 — Administration Dashboard

## What it does
A protected area at `/admin` where **moderators** and **admins** manage transport data, verify information, review reports, manage users and read the audit log.

## Sections
| Section | Moderator | Admin |
|---|---|---|
| Overview: open reports, items needing re-verification, simple usage totals | ✅ | ✅ |
| Report queue (filter, assign, transition) | ✅ | ✅ |
| Places, ranks, routes, variations, stops | edit + verify | ✅ |
| Signal guides and gestures | edit (drafts) | ✅ publish |
| Pickup notices, safety notices | ✅ | ✅ (+ `official`) |
| Categories, data sources, operators, areas, emergency contacts | — | ✅ |
| Users and roles | — | ✅ (cannot change their own role) |
| Audit log | own actions | all |

(Exact split = decision D6.)

## User journey (example: verifying a rank)
1. Log in → MFA code → `/admin`.
2. **Needs verification** list → open a rank.
3. Check the details against the source, edit if needed, choose the source, then **Mark verified**.
4. The backend sets `verification_status`, `last_verified_at` and `verified_by`, and writes an audit entry with before and after values.

## Where the code lives
| Side | Path |
|---|---|
| Backend | `admin_views.py` + `services.py` in each app (`places`, `taxi_routes`, `hand_signals`, `pickup_notices`, `safety`, `reports`); `backend/apps/accounts/admin_views.py` (users); `backend/apps/audit/` (log + stats) |
| Frontend | `frontend/src/features/admin/` — `AdminLayout.tsx`, `Overview.tsx`, `reports/`, `places/`, `routes/`, `signals/`, `notices/`, `users/`, `audit/`. **Lazy-loaded**, so the admin code is not downloaded by normal passengers. |

## Data
All content tables + `audit_log` + `usage_daily`.

## API
`/api/v1/admin/*`. See [api-contracts.md §5](../api-contracts.md).

## Rules and safeguards
- **The backend enforces every permission.** The frontend only hides buttons for convenience. Every admin endpoint has a test proving that a normal user gets 403 and an anonymous user gets 401.
- Every create, update, delete, verify, publish, role change and report transition writes to `audit_log`.
- Destructive actions use soft delete + a confirmation dialog.
- Forms use the same verification fields everywhere (shared `VerificationFields` component).

## Security and privacy
MFA required; short staff sessions; reporter identity visible only in the report detail; audit log is append-only at the database level.

## Tests
- Backend: permission matrix test (every endpoint × anonymous / user / moderator / admin); admin cannot demote themselves; audit row for every mutation.
- Frontend: route guard redirects non-staff; forms validate; the report queue's transition buttons match the allowed transitions.

## Status
🟡 First version built (2026-11-26): `/admin` page (`frontend/src/features/admin/AdminPage.tsx`) on the staff API (`backend/apps/staff/`): overview numbers, report queue with transitions, live-alert hiding, publishing safety notices with a source, user roles and blocking (admins only, never your own), audit log (moderators see their own actions). Requires a moderator/admin with two-step verification in this session. Not built yet: editing places/routes/pickup notices in the dashboard (still the developer admin), verification actions on places.
