# 04 — Taxi Route Finder

## What it does
The passenger enters **where they are** and **where they want to go**. The app shows **verified** taxi routes that connect them: which rank to go to, the destination wording to look for, known stops and variations, and instructions.

## User journey
1. Enter **From** (current location or search) and **To** (search).
2. The app lists matching routes, each showing:
   - origin rank (with distance from the user)
   - destination and the **destination wording** used on the taxi or by the driver
   - direction notes and intermediate stops (if known)
   - route variations (for example "via Main Road" vs "via the highway")
   - operator / association (only if verified)
   - passenger instructions
   - verification badge, source and last-verified date
3. Each route links to **How to stop this taxi** (feature 05) and **Directions to the rank**.
4. **No verified route?** The message reads: *"We haven't verified a taxi route for this trip yet."* It is followed by suggestions: the nearest ranks to the start, other transport types nearby, and "Report a route you know" (feature 08).

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/taxi_routes/` — `models.py` (Operator, TaxiRoute, RouteVariation, RouteStop), `selectors.py` (`search_routes`, `routes_from_place`), `services.py` (create/update/verify), `views.py` |
| Frontend | `frontend/src/features/routes/` — `RouteFinderPage.tsx`, `RouteResultCard.tsx`, `RouteDetailPage.tsx`, `RouteStopsTimeline.tsx`, `NoVerifiedRoute.tsx` |

## Data
`taxi_routes`, `route_variations`, `route_stops`, `operators`, `transport_places`, `areas`.

## How route search works (v1)
1. Resolve **From** to a point (current location, or an area's centre).
2. Find taxi ranks within a walking or short-hop radius of that point (default 3 km).
3. Return published routes from those ranks whose `destination_area_id` matches the **To** area, or whose route stops fall inside the To area's boundary.
4. Sort by distance to the rank.

This is deliberately simple and honest. It does **not** calculate transfers or journey times. Multi-leg journeys are a possible later feature.

## Rules and safeguards
- **Never invent routes.** Verified and official routes are listed first. *Changed by decision D20 (2026-11-03):* owner-reported routes (`community_reported`) may also be shown, always labelled "Reported by the community – not confirmed". `source_imported` routes are still not shown.
- The text must not imply fixed schedules or that all taxis follow identical paths. A standard note on every route: *"Routes can change. Always confirm the destination with the driver before you get in."*

## Security and privacy
Standard input validation; From/To coordinates are not stored. Write endpoints are staff only and audited.

## Tests
- Backend: route found when the To area matches; route found via a stop inside the To boundary; unverified routes excluded; no match → empty list (not an error); variations and stops returned in order.
- Frontend: "no verified route" state; the result card shows the source and date; links to the signal guide and directions.

## Status
✅ Route finder done and tested (2026-11-12): `GET /routes/search`, `GET /routes/{id}`, `GET /places/{id}/routes` (`search_routes`, `routes_from_place` in `selectors.py`); page at `frontend/src/features/routes/RouteFinderPage.tsx` (one file: card and "no route" state included). Searches by destination text (`to_q`); `to_area_id`/`from_area_id` are not built, because the area table holds only test areas. Data: owner-reported routes (D20): the two Rosebank routes (2026-11-03, from Bree and MTN) and 10 more with fares (2026-11-26: Bree → Honeydew, Cresta; MTN → Sandton, Midrand, Pretoria, Centurion, Eastgate, Bryanston; Wanderers → Krugersdorp; Wanderers Bus Terminal → Groblersdal). Each route shows its newest approved fare (features/19, D25). Operators, variations and stops: planned (no sourced data for them yet).
