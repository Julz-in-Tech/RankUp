# 05 — How to Stop a Taxi (Hand Signal Guide)

> ⭐ Key differentiating feature.

## What it does
It teaches passengers which **hand signal** to show a minibus taxi driver so that a taxi going to their destination stops for them, **for a specific area and route**.

A hand signal has no single national meaning. The same gesture can mean different destinations in different places. The app therefore never says "finger up means X" in general. It always says: **"In [area], to go to [destination], this signal is used."**

## How the data is modelled (important)
The data is split into two parts on purpose:

| Part | Table | Example |
|---|---|---|
| **Gesture**: only the *shape* of the hand | `hand_gestures` | "Index finger pointing up", with an original SVG illustration |
| **Guide**: what that shape *means* in one place | `signal_guides` | "In [area], used for taxis heading to [destination]" + source + verification date |

One gesture can have many guides in different areas, each with **its own source and verification**.

## User journey
1. **Where are you?** Pick an area (or use location → nearest area).
2. **Where are you going?** Pick a destination.
3. The app looks for verified routes (feature 04) and the **signal guides** linked to them or to that area pair.
4. **Found:** large, clear **hand illustration** + gesture name. Below it:
   - **What it means here:** *"Tells drivers you want a taxi heading to [destination]."*
   - **Destination wording to look for** on the taxi or to say to the driver
   - **Steps:** where to stand, when to signal, how to make sure the driver sees you
   - **Local variations**
   - Verification badge, source and last-verified date
   - A highlighted reminder: **"Always confirm the destination with the driver before you get in."**
5. **Not found:** *"We don't have a verified signal for this trip yet."* + **Not sure which taxi to take?** help.
6. **Not sure which taxi to take?** A short guide: ask the rank marshal or queue marshal, or ask the driver "Are you going to …?" before boarding. Plus a link to the nearest rank.
7. Users can browse all gestures in a **visual gallery** (filtered by area).

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/hand_signals/` — `models.py` (HandGesture, SignalGuide), `selectors.py` (`guides_for_journey`), `services.py` (`publish_guide` enforces the rules), `views.py`, `admin_views.py` |
| Frontend | `frontend/src/features/signals/` — `SignalGuidePage.tsx`, `JourneyPicker.tsx`, `SignalCard.tsx`, `GestureGallery.tsx`, `NotSureHelp.tsx` |
| Illustrations | `frontend/src/features/signals/illustrations/*.svg` — **original** drawings, one per `illustration_key`, each with an accessible text description |

## Data
`hand_gestures`, `signal_guides`, `taxi_routes`, `areas`, `data_sources`.

## API
`GET /signals/gestures`, `GET /signals/guides?from_area_id=&to_area_id=`, `GET /signals/guides?route_id=`, `GET /signals/guides/{id}`. Admin: CRUD + `POST /admin/signals/guides/{id}/verify` + publish.

## Rules and safeguards
- **No hand-signal meaning goes into the code or fixtures as fact.** Development fixtures use obviously fake destinations (for example "Test Destination A") marked `is_dev_fixture`.
- A guide **cannot be published** without `source_id`, `last_verified_at` and a status of `verified`/`official`. This is enforced **in the database (CHECK constraint)** and in `services.py`, and tested both ways.
- Only admins can publish guides (decision D6). Moderators can draft and edit.
- Guides older than 180 days show a "may be out of date" label.
- Real meanings must come from sources such as field surveys at ranks, taxi association information or published research, with the source recorded.

## Accessibility
- Every illustration has `alt` text describing the hand shape in words.
- High contrast, large illustrations; usable without colour.
- Text is in simple English, with short steps.

## Security and privacy
Write access is staff only, MFA protected and audited. Guide text is plain text (no HTML).

## Tests
- Backend: publishing without a source fails (service **and** DB constraint); unpublished guides hidden; moderator cannot publish; guide lookup by area pair and by route; stale flag after 180 days.
- Frontend: found state shows the illustration, meaning and confirmation reminder; not-found state shows the help; gallery filter by area; the illustration has alt text.

## Status
Planned — **needs real, sourced signal data before it is useful to passengers.** *2026-11-26:* not built on purpose. D7 shows only `verified` or `official` guides; published research alone is not verification (and the best-known research and illustrations are copyrighted). Needs an owner decision: a field check of research-sourced signals, or permission from a published source.

*2026-12-07 (owner decision, D7):* the Stop a Taxi page (`frontend/src/features/info/InfoPages.tsx`) now shows **four signs from published reports**, listed in `frontend/src/features/info/handSignals.ts`:
- **Town:** index finger up (Johannesburg, including Cosmo City). Mail & Guardian, 28 June 2013; Randburg Sun, 3 April 2023.
- **Local trip:** index finger down (Cosmo City, where it is also used for Randburg). Randburg Sun.
- **Orange Farm:** palm up, fingers curled round an invisible fruit (Johannesburg). Mail & Guardian.
- **Diepsloot:** hand waved up and down (Cosmo City). Randburg Sun.

How they are shown:
- Each sign shows its picture, how to make it and the place it's used. One note above the list says they are reported, not yet checked by RankUp.
- Sources are recorded per sign in `handSignals.ts` but **not shown on the page** (owner's choice, 2026-12-07, to keep the page simple).
- Each sign has an original drawing (`frontend/src/features/info/HandSignalArt.tsx`, built from the app's lucide icons plus motion marks) with a text description for screen readers. No published illustration is copied.
- Sources were checked on 2026-12-07.
- Train station, shopping mall, T-junction and Sebenza were left out because no source could be found.
- Tests: `frontend/src/features/info/handSignals.test.tsx` checks that every sign has a place, a picture and a recorded source, and that unconfirmed ones stay out.

The backend `hand_signals` app and admin verification are still planned.
