# 15 — Map views and walking directions

## What it does
**On every map** (Nearby Transport, Taxi Ranks, place details):
- **Map view** button: **Street** (default), **Satellite** (photos), **Hybrid** (photos with roads and place names) and **Terrain** (hills, contour lines and the coordinate grid). The choice is remembered on this device.
- **Full screen**: the map fills the screen; × or Esc to leave.
- **Find me**: asks for location only when tapped, then moves the map to you.
- Drag and zoom freely. The map only re-fits itself when the places or the route change, never on its own while you're looking around.

**On a place's page** ("Walk there"):
1. **Show walking route**: plans a walk from the starting point chosen on Home/Nearby (or your location, asked once), draws it on the map and lists every step ("Turn right onto Plein Street", 40 m) with the total distance and time.
2. **Start walking**: turn-by-turn guidance. The next instruction is shown large ("In 40 m · Turn left onto Klein Street"), with the distance and time left. The map follows you; drag it away and a **Re-centre** button appears. Off the route by more than 45 m? A new route is planned from where you are. Within 25 m of the place: "You've arrived", and tracking stops.
3. **Stop** ends tracking at any time. "Get directions" still opens the phone's own maps app.

Not Google Street View (360° street photos): that needs a paid Google Maps account.

## Privacy and safety
- Location is read **only after a tap**. Live tracking (`watchPosition`) runs **only** between *Start walking* and *Stop* / arrival / leaving the page. No background tracking; a web page can't track when closed anyway.
- To plan a route, the start and end points go to **our backend**, which asks the routing service. The browser never sends your location to a third party directly. Points are **not stored and not logged** (the log filter strips query strings).
- The screen is kept awake while walking (Wake Lock API, where supported).
- The panel reminds walkers to stay alert and keep their phone out of sight; on arrival, to confirm the destination with the driver or marshal.

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/geo/directions.py` (routing provider + plain-English instructions), `apps/geo/views.py` (`WalkingDirectionsView`), `apps/geo/serializers.py` |
| Frontend | `src/components/map/MapView.tsx` (views, full screen, find me, route line, follow), `src/components/map/mapLayers.ts` (tile sources), `src/features/places/useWalkingNavigation.ts` (route + live guidance), `src/features/places/WalkingDirections.tsx` (the panel), `src/lib/navigation.ts` (the maths) |

## Marker performance (performance fix 2, 2026-11-29)
- Each rank and alert pin is its own memoised component (`RankMarker`, `AlertMarker` in `MapView.tsx`), with a stable `position` and `eventHandlers`. Why: react-leaflet re-binds a marker's handlers (`off` + `on`) for every new `eventHandlers` object, and calls `setLatLng` for every new `position` array.
- Pages pass stable click handlers: Home's `selectRank` and `selectAlert` use `useCallback`, and its empty lists are shared constants.
- Measured on the home map with 50 ranks and 5 alerts (`src/components/map/MapView.test.tsx`):

| Change | Before | After |
|---|---|---|
| A home re-render that changes nothing on the map (e.g. "Find me" at the same spot) | 55 markers re-rendered, 55 rebound, 55 `setLatLng` calls | 0 / 0 / 0 |
| Select a rank | 55 / 55 / 55 | 1 marker re-rendered |
| Switch to another rank, or from a rank to an alert | 55 / 55 / 55 | 2 markers re-rendered |
| New data: one rank moved, one removed | 49 / 49 / 49 | 1 re-rendered, 1 `setLatLng` |

- A page that passes a new `onSelect` on every render still re-binds every marker's handlers (tested), so pages must keep it stable.

## API
`GET /directions/walking?from_lat=&from_lng=&to_lat=&to_lng=` → `{distance_m, duration_s, path: [{lat, lng}], steps: [{instruction, distance_m, location}], attribution}`. Points must be inside Southern Africa and at most **20 km** apart (straight line). Rate limit **20/min** (scope `directions`). Routing service down or no route: `503 directions_unavailable`.

## External services
| Service | Used for | Notes |
|---|---|---|
| OpenStreetMap tiles | Street view | D5: development only; production needs a tile provider |
| Esri World Imagery (+ reference layers) | Satellite, Hybrid | Free with attribution; heavy production use needs an Esri/ArcGIS account or another imagery provider |
| OpenTopoMap | Terrain | Free, light use, CC-BY-SA; can be slow |
| OSRM "foot" server by FOSSGIS (`routing.openstreetmap.de`) | Walking routes | Decision **D19**: development only, light use. Production sets `DIRECTIONS_OSRM_URL` to a self-hosted OSRM or a commercial routing API |

Tile hosts are listed in `img-src` in `frontend/vercel.json`; a new host must be added there too.

## Tests
- Backend (`apps/geo/tests/test_directions.py`): route + plain-English steps (routing service mocked), service down → 503, no route → 503, bad / outside-SA / too-far points → 400 without contacting the service, rate limit, refuses a non-https routing URL, instruction wording.
- Frontend: navigation maths (`src/lib/navigation.test.ts`: distance from route, step advance incl. skipped turns, arrival, distance left, durations); place page plans a route and guides through simulated GPS positions to arrival, then stops tracking (`src/app/app.test.tsx`). Marker performance: the counts above (`src/components/map/MapView.test.tsx`, react-leaflet replaced by a recording stand-in).
- Checked by hand (2026-11-03): real route CBD → Noord Taxi Rank (760 m, ~10 min) on all four views; production build with the production security headers loads every tile.

## Status
✅ Backend done · ✅ Frontend done · ✅ Tested. Production routing/tile providers: Phase 6.
