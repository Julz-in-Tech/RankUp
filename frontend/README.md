# RankUp — Frontend

React 18 · TypeScript · Vite 8 · Tailwind CSS 3 · React Router 7 · TanStack Query 5 · Leaflet

Everything the user sees lives in this folder. **No transport data is hard-coded here.** All of it comes from the backend API.
**How to run it:** see [Running the project](../README.md#running-the-project) in the main README.

## What works now
| Page | URL | Status |
|---|---|---|
| Home | `/` | ✅ Search, "use my location", shortcuts, nearby preview, recent searches (this device only) |
| Nearby transport | `/nearby` | ✅ Map + list, distance and transport-type filters, from the real API |
| Find a taxi rank | `/ranks` | ✅ Ranks near a place, or search ranks by name |
| Place details | `/places/:id` | ✅ Verification, source, last-checked date, directions |
| Taxi routes, Hand signals, E-hailing, Safety, Account | | 🟡 Pages exist and say honestly that the feature is coming. Their backend is not built yet. |

## Layout
```
frontend/
├── public/                  logo.svg, favicon.svg
├── src/
│   ├── main.tsx             entry point
│   ├── index.css            Tailwind + shared classes (.card, .btn-primary, .chip…)
│   ├── app/                 AppShell (header, nav, bottom bar), routes, Providers, OriginContext
│   ├── api/
│   │   ├── schema.d.ts      GENERATED from backend/openapi.yaml. Never edit by hand.
│   │   ├── types.ts         short names for the generated types
│   │   ├── client.ts        the only code that calls fetch(): errors → ApiError
│   │   └── queries.ts       TanStack Query hooks (useNearbyPlaces, usePlace, useAreaSearch…)
│   ├── components/
│   │   ├── brand/Logo.tsx   the RankUp logo
│   │   ├── ui/              Badges (verification, TEST DATA), loading/empty/error/coming-soon states
│   │   ├── map/             MapView (lazy-loaded Leaflet), category icons and colours
│   │   └── search/          AreaSearch (accessible autocomplete)
│   ├── features/            home, nearby, ranks, places, info (coming-soon pages)
│   ├── hooks/useGeolocation.ts   asks for location ONLY when the user taps a button
│   ├── lib/                 formatting, recent searches
│   └── test/                test setup, fake API helpers, test fixtures
```

## The logo
A **map pin** (finding your place) holding two **rank chevrons pointing up** ("rank" + "up"), in route blue with taxi amber.
Files: `public/logo.svg` (full logo), `public/favicon.svg` (browser tab icon), `src/components/brand/Logo.tsx` (in the app).

## How the frontend talks to the backend
1. The browser only ever talks to **one address** (`http://localhost:5173` in development).
2. Vite forwards anything under `/api` to Django (port from `BACKEND_PORT` in the root `.env`). In production nginx does the same job.
3. Same address = cookies stay first-party and **no CORS setup is needed**.
4. When the backend API changes: `npm run api:types` regenerates `src/api/schema.d.ts`, and TypeScript shows every place that needs updating. CI fails if you forget.

## Design tokens
| Token | Colour | Use |
|---|---|---|
| `brand-700` | Route blue `#1E3A8A` | Primary buttons, active navigation, links |
| `accent-500` | Taxi amber `#F59E0B` | Highlights, taxi rank markers, "use my location" |
| `verified-700` | Green `#15803D` | Verified / official badges |
| `caution-700` | Amber-brown `#B45309` | Unconfirmed, may be out of date |
| `danger-700` | Red `#B91C1C` | Errors, emergency button |
| `info-700` | Sky `#0369A1` | Information messages |

Badges always combine **icon + text + colour**; colour alone never carries meaning.

## Debugging tips
- **Is the bug in the frontend?** Open the same `/api/v1/...` URL in the browser. If the JSON is right, the bug is here.
- Browser DevTools → **Network** → filter `api/v1` shows every request and response.
- Run one test file: `npx vitest run src/app/app.test.tsx`. Watch mode: `npm run test:watch`.
- The map is replaced by a placeholder in unit tests (Leaflet needs a real browser).
