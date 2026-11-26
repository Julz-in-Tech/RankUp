# 17 — Live alerts ("like Waze")

## What it does
Passengers tell each other **what is happening right now**: a taxi strike, a protest or blockade, a closed road, a closed rank, a long wait with few taxis, a crash, flooding, **police or a roadblock ahead**, **heavy traffic**, or that a spot feels **unsafe right now** (the last three added 2026-11-26 on the owner's request). An alert appears on everyone's map **at once**, labelled *"Reported by the community – not confirmed"*. Other passengers tap **Still there** or **It's over**, so alerts stay up while they are true and disappear when they are not.

Added on the owner's request (2026-11-12). It changes two earlier rules, so it is decision **D21** in [../decisions.md](../decisions.md).

## User journey
1. Open **Live Alerts** (menu → *Stay safe*), or the card in the Safety Centre.
2. Choose where you are: **Use my location** or search an area. The map and list show alerts within 15 km, closest first. The list refreshes every minute.
3. Each alert shows: what it is, how far away, when it was reported and last confirmed, and how many people say it's still happening (or over).
4. **Still there** / **It's over**: one vote per person per alert; you can change your mind.
5. **Report what's happening:** choose the type, then the place: your own location (default when you used *Use my location*) or a spot you tap on the map. **Send alert**.
   If the same thing was already reported within 500 m, your report counts as a confirmation instead of a duplicate ("Someone already reported this nearby").

## How it stays safe (decision D21)
| Risk | Safeguard |
|---|---|
| False or malicious alerts | Always labelled *not confirmed*; automatic expiry; "It's over" votes remove it (≥ 2 and more than "still there"); moderators can hide any alert (audited); 5 reports per hour per phone |
| Naming, accusing or doxxing people | **No free text, no photos**: only a fixed list of event types. Harassment or crime goes to the private report form or emergency numbers |
| Revealing exactly where someone stood | The location is rounded to a **~200 m grid** before it is saved; the exact point is never stored |
| Tracking people | **No IP address is stored.** Votes and self-vote prevention use `HMAC(secret, IP + date)`: the same phone gets the same key for one day only, and the IP cannot be worked out from it |
| Stale alerts | Each type has a lifetime (strike 6 h, protest/road/rank closure 4 h, flooding 3 h, crash and unsafe 2 h, long wait, police and heavy traffic 1 h), extended by "still there" votes, **never beyond 24 h**. Longer events become moderated safety notices (feature 07) |
| Police alerts used to dodge law enforcement | *Changed 2026-11-26 (owner's decision, as on Waze):* a "Police or roadblock ahead" type exists, worded neutrally, lasting only 1 h. Passengers mostly use it to expect delays |
| Branding a neighbourhood as "high crime" | There is **no permanent crime label**. "Unsafe here – be alert" is a live alert about right now: 2 h lifetime, rounded location, removable by "It's over" votes and moderators. Sourced crime statistics (e.g. SAPS) would be a separate, cited map layer |

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/alerts/` — `models.py` (CommunityAlert, AlertVote, types and lifetimes), `services.py` (`report_alert`, `vote_on_alert`, `hide_alert`, `person_key`), `views.py`, `admin.py` (hide action). Rounding: `backend/apps/safety/geo.py` |
| Frontend | `frontend/src/features/alerts/` — `AlertsPage.tsx`, `AlertsMap.tsx` (Leaflet, lazy-loaded via `LazyAlertsMap.tsx`) |

## Data
`community_alerts`, `community_alert_votes` (see [../database.md](../database.md)), `audit_log` for moderator actions.

## API
`GET /alerts?lat&lng&radius_m`, `POST /alerts` `{alert_type, location}`, `POST /alerts/{id}/votes` `{vote}`, `GET /alerts/types` (see [../api-contracts.md](../api-contracts.md)). No account needed.

## On the home map *(2026-11-26)*
Live alerts also appear on the home map as round pins with an icon per type (`frontend/src/components/map/alertStyle.tsx`), counted in the status line, and tapping one shows a card with **Still there** / **It's over**. A clay **Report** button on the map opens the Live Alerts page, so reporting is one tap away, as on Waze.

## Moderation
Until the admin dashboard exists (Phase 4), moderators use the developer admin (`/django-admin/`, dev only): **Live community alerts → select → "Hide from the public map"**. Each hide writes an `audit_log` row.

## Tests
- Backend (`apps/alerts/tests/test_alerts.py`): shown at once with the unconfirmed label; location rounded; no IP stored; free text and unknown types rejected; nearby duplicate becomes a confirmation; different type or far away → new alert; one vote per person, changeable; enough "gone" votes remove it; expiry and the 24 h cap; rate limit → 429; moderator hide audited; fixed list of types.
- Frontend (`src/features/features.test.tsx`): asks for a starting point; list shows the label, age and confirmation count; "Still there" sends a vote; reporting sends only the type and location.

## Status
✅ Backend done · ✅ Frontend done · ✅ Tested (2026-11-12). Map markers are checked in the browser only (Leaflet is not unit tested).
