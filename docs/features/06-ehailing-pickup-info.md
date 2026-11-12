# 06 — E-hailing Pickup Information

## What it does
It tells passengers about places where **Uber, Bolt and other e-hailing services** may have trouble picking people up: official restrictions, access rules (for example a mall's designated pickup zone), reported disputes and temporary disruptions. Passengers can then choose a sensible pickup point.

## The five notice types (always shown clearly)

| Type | Badge text for passengers | Who can create it |
|---|---|---|
| `official_restriction` | **Official restriction** | Admin only, and the source must be official or an operator |
| `verified_access_rule` | **Access rule (verified)** | Moderator / admin |
| `temporary_disruption` | **Temporary disruption** (expires on a date) | Moderator / admin |
| `reported_dispute` | **Reported issue – check before you go** | Moderator / admin after review |
| `unverified_report` | **Unconfirmed report** | Moderator chooses to publish, clearly labelled |

**A place is never described as an "official no-pickup zone" unless the notice type is `official_restriction`.**

## User journey
1. Open **E-hailing Information**, or tap "Check Pickup Restrictions" on the home page.
2. Use your location or search an area. You can filter by service (Uber, Bolt, …) and by type.
3. See notices on the map and in a list. Each shows: location, services affected, type badge, description, verification status, **date reported, last verified, expiry date** and source.
4. Tip box: *"If pickup is difficult here, consider meeting your driver at [nearest verified pickup point]"* (only if one exists in the data).
5. **Is this wrong?** → report form (feature 08).

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/pickup_notices/` — `models.py` (EhailingService, PickupNotice), `selectors.py`, `services.py` (type/source rules, expiry), `views.py`, `admin_views.py` |
| Frontend | `frontend/src/features/ehailing/` — `PickupInfoPage.tsx`, `NoticeCard.tsx`, `NoticeTypeBadge.tsx`, `ServiceFilter.tsx` |

## Data
`pickup_notices`, `pickup_notice_services`, `ehailing_services`, `data_sources`, `areas`, `transport_places`.

## API
`GET /pickup-notices`, `GET /pickup-notices/{id}`; admin CRUD + verify.

## Writing guidelines (for moderators, also shown in the admin form)
- Neutral and factual: *"Passengers have reported that e-hailing drivers were asked to leave the area near X."*
- **Never** encourage confrontation, name individuals, or blame a group.
- Prefer giving a safe alternative over describing conflict.
- Temporary notices must have an `expires_at`. Expired notices disappear automatically.

## Security and privacy
- `official_restriction` with a non-official source → rejected by the service (tested).
- Every create, edit and verify is audited.
- Reporter identities are never shown on notices.

## Tests
- Backend: type rules; expired notices hidden; service filter; moderator cannot create `official_restriction`.
- Frontend: each type renders the correct badge text (not only a colour); dates displayed; "report incorrect" link pre-fills the target.

## Data loaded (2026-11-12)
`python manage.py import_pickup_notices` loads `backend/apps/pickup_notices/data/pickup_notices.json`: three notices from a **Daily Maverick** report of 18 Dec 2025 (Park Station, Sandton and Rosebank Gautrain stations), stored with source kind `news`, status "Not yet verified" and the report date. They are `reported_dispute` / `unverified_report`, **never** `official_restriction`. Sandton Gautrain Station was added to the places file from OpenStreetMap for this. Wording follows the guidelines above (no group is blamed).

## Status
✅ Backend done · ✅ Frontend done · ✅ Tested (2026-11-12). Public API, rules, import and page (`frontend/src/features/ehailing/PickupInfoPage.tsx`, one file). Staff editing: developer admin (dev only, saves audited) until the admin dashboard (Phase 4). Added `GET /ehailing-services` for the filter, and `alternative_pickup` for the tip box.
