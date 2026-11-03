# 11 — Search and Geocoding

## What it does
Turns what the user types ("Cosmo City", "Mall of Africa", "Bree Street") into a place on the map. It is used by every search bar in the app.

## Two-step approach
1. **Our own `areas` table first** (fast, free, works offline-ish): suburbs, townships, CBDs, landmarks and shopping centres, plus **aliases** ("Town", "Joburg CBD", "Jozi"). This powers **autocomplete** using the trigram index.
2. **External geocoder second**, only when the user presses Enter on something we don't know. The call goes **through our backend** (`GET /geocode`) so any API key stays on the server, results are cached, and use is rate limited.

> Note: the public Nominatim (OpenStreetMap) service **does not allow autocomplete** and allows max 1 request/second. This is why autocomplete uses our own table.

## Provider interface (swappable)
```python
# backend/apps/geo/providers/base.py
class GeocodingProvider(Protocol):
    def geocode(self, query: str, *, country: str = "za") -> list[GeocodeResult]: ...
```
Implementations: `NominatimProvider` (dev / light use), `FakeProvider` (tests). A commercial provider can be added later without touching other modules. The provider is chosen in settings (`GEOCODER=nominatim`).

## Reverse geocoding: "You're near …" *(added 2026-11-03)*
After the user shares their location (Nearby, Taxi Ranks, the map's "find me", the start of a walking route), the app shows the street address, e.g. **"You're near Von Weilligh Street, Newtown, Johannesburg"**, so people can check the app found the right spot.
- `GET /geocode/reverse?lat=&lng=` → `{label, attribution}`. Backend: `apps/geo/geocoding.py` (Nominatim, `GEOCODER_URL`). Frontend: `useAddress()` in `src/api/queries.ts`, `src/components/location/AddressLine.tsx`.
- Nominatim allows **1 request/second for the whole app**: enforced across workers with a 1-second lock in Redis; when busy, the user sees "Address not available right now". Per-IP limit 10/min (`geocode` scope).
- **Not cached on the server** (unlike the planned forward `/geocode`): a cache keyed by location would be a record of where people were. The browser keeps answers in memory only, rounded to ~10 m.
- Not updated continuously while walking (the service's 1/second limit); the turn instructions name the streets instead.

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/geo/` — `models.py` (Area, AreaAlias), `selectors.py` (`search_areas`), `providers/`, `views.py` |
| Frontend | `frontend/src/components/search/LocationSearchBar.tsx`, `frontend/src/api/queries/useAreaSearch.ts` (debounced, min 2 chars) |

## Data
`areas`, `area_aliases`. Seeded from OpenStreetMap place names for Gauteng (ODbL, attribution shown on the map).

## API
`GET /areas/search?q=`, `GET /geocode?q=`.

## Security
- **SSRF-safe:** the provider URL is fixed in config. User text is only sent as a URL-encoded query parameter.
- Outbound timeout 5 s; results limited to South Africa; cached for 24 h.
- `q` is limited to 2–100 characters.

## Tests
Alias matching; typo tolerance; provider failure → friendly 503 error with search falling back to our areas; the fake provider is used in tests (no real network calls in CI).

## Status
🟡 Area autocomplete done (backend + frontend). Reverse geocoding ("You're near …") done and tested. Forward geocoder (`/geocode?q=`) not built yet.
