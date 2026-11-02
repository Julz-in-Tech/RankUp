# 08 — Community Reports and Moderation

## What it does
Lets passengers tell us when something is wrong or unsafe. Every report goes into a **private moderation queue**. Moderators review it and may then correct data or publish a notice. **A report is never published as fact by itself.**

## Report types
`wrong_rank_info` · `wrong_route_info` · `wrong_signal_info` · `pickup_dispute` · `unsafe_location` · `suspicious_activity` · `harassment` · `other`

Anonymous reports are allowed only for the "wrong … info" types (decision D8).

## User journey (passenger)
1. Tap **Report** on any rank, route, signal guide or notice (the target is pre-filled), or open **Report an issue** from the Safety Centre.
2. Choose the type, describe it (10–2000 characters, plain text), and optionally mark a location on the map.
3. Before sending, a notice explains: *"Your report is private. Our team will review it. It will not be published with your name."*
4. Confirmation screen. Logged-in users can follow the status under **My Account → My reports**.

## Moderation workflow (state machine)

```
submitted ──► in_review ──► accepted   (moderator then fixes data / creates a notice)
                   │
                   ├──────► rejected   (with a reason)
                   └──────► duplicate  (linked to the original report)
```
- Only these transitions are allowed. Anything else returns 409 (tested).
- Every transition writes a `report_events` row **and** an `audit_log` row.
- "Accepted" does **not** publish anything automatically. The moderator takes a separate, audited action.

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/reports/` — `models.py` (Report, ReportEvent), `state_machine.py`, `services.py` (`submit_report`, `transition_report`), `selectors.py`, `views.py`, `admin_views.py` |
| Frontend | `frontend/src/features/reports/` — `ReportForm.tsx`, `ReportTypePicker.tsx`, `ReportSubmitted.tsx`; admin queue in `frontend/src/features/admin/reports/` |

## Data
`reports`, `report_events`, `audit_log`.

## API
`POST /reports`, `GET /me/reports`; admin: `GET /admin/reports`, `GET /admin/reports/{id}`, `POST /admin/reports/{id}/transition`.

## Security and privacy
- Rate limited: 10 per day per user, 3 per day per IP when anonymous.
- `GET /me/reports` returns **only the user's own reports** and does not include moderator notes.
- The reporter's identity and the exact location are visible only to staff.
- Description stored as plain text, rendered as text (XSS-safe).
- Deleting an account removes the link between the user and their reports.
- No file uploads in v1 (D9).

## Tests
- Backend: allowed and disallowed transitions; anonymous allowed only for correction types; IDOR (user A cannot see user B's report → 404); rate limit → 429; XSS payload stored as text; audit row created per transition.
- Frontend: validation messages; pre-filled target; success state; error state on 429.

## Status
Planned
