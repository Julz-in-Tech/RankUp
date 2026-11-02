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
🟡 Area autocomplete done (backend + frontend). External geocoder (`/geocode`) not built yet.
