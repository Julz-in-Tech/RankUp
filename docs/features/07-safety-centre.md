# 07 — Passenger Safety Centre

## What it does
One place for **verified safety notices**, **passenger guidance**, **reporting a concern**, **emergency numbers** and (later) **sharing a trip with someone you trust**.

> RankUp is **not** an emergency-response service. This statement is shown on the safety page and next to emergency numbers.

## Sections

### 1. Safety notices
Moderated notices: unsafe pickup conditions, disruptions (strikes, road closures) and general guidance. Each notice has a severity (Info / Caution / Warning), area, valid-until date, source and verification status. Map locations are **coarsened** (area level, not an exact spot).

### 2. Report a concern
This links to the reporting form (feature 08) with these types: wrong rank / route / signal info, pickup dispute, unsafe location, suspicious activity, harassment, other. **Reports are never published automatically.**

### 3. Emergency numbers
Loaded from the `emergency_contacts` table. Each entry has a source and last-verified date, maintained by admins. Each number is a **tap-to-call button the user presses themselves** (`tel:` link). The app never calls or sends location silently.
*Candidates for admins to verify and enter, not to be hard-coded: SAPS 10111, ambulance/fire 10177, 112 from mobile phones.*

### 4. Share my trip *(later phase; decision D15)*
- The user taps **Share trip**, sees exactly what will be shared (from, to, rank, route, start time; an optional **one-time** location snapshot that is off by default) and confirms.
- The app creates a private link (random token, expires in ≤ 12 h, can be revoked) and opens the phone's **share sheet**, so the user sends it via WhatsApp/SMS themselves.
- **No continuous or background tracking. No public listing.**

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/safety/` — `models.py` (SafetyNotice, EmergencyContact, later TripShare), `selectors.py`, `services.py`, `views.py`, `admin_views.py` |
| Frontend | `frontend/src/features/safety/` — `SafetyCentrePage.tsx`, `SafetyNoticeList.tsx`, `EmergencyContacts.tsx`, `EmergencyButton.tsx` (in the app header), later `ShareTrip/` |

## Data
`safety_notices`, `emergency_contacts`, later `trip_shares`.

## API
`GET /safety/notices`, `GET /safety/emergency-contacts`; admin CRUD; later `/me/trip-shares`, `GET /share/{token}`.

## Rules and safeguards
- Notices are written in neutral language and never name or accuse individuals.
- Expired notices hide automatically.
- Emergency actions always need an explicit tap.

## Security and privacy
- Trip share tokens: 256-bit random; only the hash is stored; `noindex` on the share page; rate limited.
- No exact report locations are ever shown publicly.

## Tests
- Backend: expired notices hidden; coarsened location in the public serializer; emergency contacts ordered; (later) share token expiry and revocation, and other users' shares give 404.
- Frontend: disclaimer visible; tel: links have clear labels; the emergency button is reachable from every page via keyboard.

### 5. Safety tips *(added 2026-11-02)*
General passenger advice that applies anywhere (before you leave, at the rank, on the way, at night, if something feels wrong). It is plain guidance, not transport data, so it lives in the frontend: `frontend/src/features/safety/SafetyTips.tsx`. Anything about a **specific** place or time (an unsafe stop, a strike) must be a moderated safety notice instead.

## Status
✅ Safety notices, emergency numbers and reporting done and tested (2026-11-12). Emergency numbers (10111, 10177, 112) come from the Western Cape Government page "Know who you can call in an emergency", loaded with `python manage.py import_emergency_contacts` (checked 2026-11-12; a 2024 proposal would move to 112 only, so re-check). No safety notices are published yet: none was current when checked (the July 2026 Gauteng taxi shutdown threat was called off). Frontend files: `SafetyPage`/`EmergencyPage` in `frontend/src/features/info/InfoPages.tsx`, plus `features/safety/SafetyNoticeList.tsx` and `features/safety/EmergencyContacts.tsx`. Live, unmoderated alerts are a separate feature: [17-live-alerts.md](17-live-alerts.md). Trip sharing: later phase.
