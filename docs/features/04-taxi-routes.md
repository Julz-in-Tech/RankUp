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
- **Never invent routes.** Only `verified` or `official` routes are listed as answers. `source_imported` / `community_reported` routes are not shown in v1.
- The text must not imply fixed schedules or that all taxis follow identical paths. A standard note on every route: *"Routes can change. Always confirm the destination with the driver before you get in."*

## Security and privacy
Standard input validation; From/To coordinates are not stored. Write endpoints are staff only and audited.

## Tests
- Backend: route found when the To area matches; route found via a stop inside the To boundary; unverified routes excluded; no match → empty list (not an error); variations and stops returned in order.
- Frontend: "no verified route" state; the result card shows the source and date; links to the signal guide and directions.

## Status
Planned
