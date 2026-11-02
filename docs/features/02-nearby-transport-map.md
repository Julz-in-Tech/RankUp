# 02 — Nearby Transport and Map

## What it does
Shows **all kinds of transport** near the user (or near any place they search for) on an interactive map and in a list sorted by distance: taxi ranks, taxi stops, metered taxis, bus stops and stations, Gautrain stations, rail stations and long-distance bus terminals.

## User journey
1. The user taps **Use my current location** → the browser asks for permission.
   - **Allowed:** the map centres on the user and a blue dot shows their position.
   - **Denied or unavailable:** the message "No problem — search for a place instead" appears and the search box is focused.
2. The backend returns nearby places. They appear as **category icons** on the map and as a list.
3. Filter chips: transport type (multi-select) and radius (1 / 5 / 10 / 20 km / All).
4. **Map ⇄ List** toggle. On mobile the list is a bottom sheet over the map.
5. Tapping a marker or list item opens a **detail card**: name, category, area or address, distance, verification badge, operating hours (only if verified), routes from here, and a **Directions** button.
6. **Directions** opens the phone's map app (`geo:` link / Google Maps / Apple Maps URL). We do not build our own turn-by-turn navigation.

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/places/` — `models.py` (TransportCategory, TransportPlace, PlaceAlias), `selectors.py` (`nearby_places`, `search_places`), `views.py`, `serializers.py` |
| Backend | `backend/apps/core/verification.py` — the shared verification block |
| Frontend | `frontend/src/features/nearby/` — `NearbyPage.tsx`, `FilterBar.tsx`, `PlaceList.tsx`, `PlaceDetailCard.tsx` |
| Frontend | `frontend/src/components/map/` — `MapView.tsx` (lazy-loaded), `CategoryMarker.tsx`, `UserLocationMarker.tsx` |
| Frontend | `frontend/src/hooks/useGeolocation.ts` |

## Data
`transport_categories`, `transport_places`, `place_aliases`, `areas`, `data_sources`.

## API
- `GET /categories`
- `GET /places/nearby?lat=&lng=&radius_m=&categories=&page=`
- `GET /places/{id}`

## How the distance search works (beginner explanation)
PostGIS stores each place as a point on the earth. The query is:
```sql
SELECT ..., ST_Distance(location, :user_point) AS distance_m
FROM transport_places
WHERE ST_DWithin(location, :user_point, :radius_m)   -- uses the spatial index, fast
  AND is_published AND deleted_at IS NULL
ORDER BY distance_m
```
`ST_DWithin` uses a **spatial index**: like a book index, it jumps straight to nearby points instead of checking every row. In code this is written with GeoDjango (`.filter(location__dwithin=...)`), which produces the same parameterised SQL.

## Rules and safeguards
- **Never invent a place or coordinates.** Every record comes from the database with a source.
- Dev fixtures show a visible **TEST DATA** badge.
- Fares, schedules, contacts and hours are shown **only** if the record is verified or official.
- **If the map fails to load** (slow network, tiles blocked), the list view still works on its own.

## Security and privacy
- Coordinates are validated (numbers, inside Southern Africa bounds) and **never stored or logged**.
- `radius_m` max is 50 000, `page_size` max is 50. Rate limited to 60 requests per minute per IP.
- The map tile provider gets tile requests, not the user's exact coordinates.

## Tests
- Backend: places inside and outside the radius; sort order; category filter; unpublished, deleted and fixture data hidden in production mode; radius over the cap → 400; invalid latitude/longitude → 400; SQL injection strings in `categories` → 400.
- Frontend: geolocation allowed, denied and timeout (mocked); filter changes refetch; map/list toggle; detail card shows the verification badge; map error falls back to the list.
- Playwright: mobile bottom sheet; keyboard navigation through the list.

## Status
✅ Backend done · ✅ Frontend done · ✅ Tested. Map markers render in the browser only (not unit tested; browser tests with Playwright are planned).
