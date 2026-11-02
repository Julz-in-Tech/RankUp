# 03 — Taxi Rank Finder

## What it does
A page dedicated to **minibus taxi ranks**. Users find ranks near them, or search for a rank by name, suburb, township, landmark or shopping centre, even when they are far away (for example, planning tomorrow's trip).

## User journey
1. Open **Find a Taxi Rank**.
2. Choose a starting point: **current location**, or search ("Bara", "Noord", "Mall of Africa", "Cosmo City").
3. Choose a distance: **Within 1 km · 5 km · 10 km · 20 km · All available** (the server caps "All" at 50 km).
4. See a list of ranks with the distance and the number of known routes, plus the map.
5. Open a rank → **Rank page**: address, verification status, operating information (if verified), **destinations served** (from verified routes), and **Directions**.
6. From a destination → "How do I stop this taxi?" links to the hand-signal guide for that route (if one exists).

## Where the code lives
| Side | Path |
|---|---|
| Backend | Reuses `backend/apps/places/` (filter `categories=taxi_rank`) and `backend/apps/taxi_routes/selectors.py::routes_from_place` |
| Frontend | `frontend/src/features/ranks/` — `RankFinderPage.tsx`, `RadiusFilter.tsx`, `RankCard.tsx`, `RankDetailPage.tsx` |

## Data
`transport_places` (category `taxi_rank`), `place_aliases`, `taxi_routes`.

## API
`GET /places/nearby?categories=taxi_rank`, `GET /places/search?q=&categories=taxi_rank`, `GET /places/{id}`, `GET /places/{id}/routes`.

## Rules and safeguards
- If a rank has no verified routes, show: *"We haven't verified the routes from this rank yet. Ask a rank marshal for help."* **Never guess destinations.**
- The radius choice is a request. The **server enforces the maximum**.

## Security and privacy
Same as feature 02. Search text is limited to 2–100 characters and searched with the trigram index, never string-concatenated into SQL.

## Tests
- Backend: alias search ("Bara" → Bara Rank); radius buckets; `taxi_rank` filter excludes bus stops; empty results return 200 with `count: 0`.
- Frontend: radius chip changes the query; "no verified routes" message; the rank page renders the destination list from the API (not hard-coded).

## Status
✅ Backend done · ✅ Frontend done · ✅ Tested. Destinations list waits for feature 04 (routes).
