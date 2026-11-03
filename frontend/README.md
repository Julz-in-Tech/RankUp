# RankUp — Frontend

React 18 · TypeScript · Vite 8 · Tailwind CSS 3 · React Router 7 · TanStack Query 5 · Leaflet

Everything the user sees lives in this folder. **No transport data is hard-coded here.** All of it comes from the backend API.
**How to run it:** see [Running the project](../README.md#running-the-project) in the main README.

## What works now
| Page | URL | Status |
|---|---|---|
| Home | `/` | ✅ Search, "use my location", shortcuts, nearby preview, recent searches (this device only) |
| Nearby transport | `/nearby` | ✅ Map + list, distance and transport-type filters, from the real API |
| Taxi Ranks | `/ranks` | ✅ Ranks near a place, or search ranks by name |
| Place details | `/places/:id` | ✅ Verification, source, last-checked date, directions |
| Help & FAQ | `/help` | ✅ Searchable questions with topic filters |
| Safety Centre, Emergency information | `/safety`, `/emergency` | ✅ Safety tips; emergency guidance (verified numbers come later, feature 07) |
| Installable app + offline | | ✅ PWA (feature 14) |
| Taxi routes, Stop a Taxi, Fares, Walk Trail, E-hailing, Account | | 🟡 Pages exist and say honestly that the feature is coming. Their backend is not built yet. |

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

## Look and feel: dark glass
RankUp has **one** look: dark "glass". There is no light/dark switch, so never add `dark:` classes.
- The page is near-black ink (`ink-950`) with soft blue and amber glows behind it (`body::before` in `src/index.css`).
- Panels are see-through glass. Use the shared classes in `src/index.css` instead of picking colours by hand:

| Class | Use |
|---|---|
| `.glass` | Any panel or tile (add your own padding and rounding) |
| `.glass-solid` | Things that float over content: menus, dropdowns, sheets |
| `.card` | A glass panel with standard padding |
| `.input` | Text and search inputs |
| `.btn-primary` / `.btn-secondary` / `.chip` / `.link` | Buttons, filter chips and links |

- Text colours: headings `text-white`, body `text-slate-200`, secondary `text-slate-300`, hints `text-slate-400`.
- Newer pages also use `.surface` (same as `.glass`), `.num` (numbers that line up) and the tokens `fg` / `fg-2` / `fg-3` (heading / body / hint text), `line` (hairline border) and `rounded-btn` / `rounded-card` / `rounded-card-lg`.
- The map tiles are darkened with a CSS filter (bottom of `src/index.css`). The tile provider itself is unchanged (decision D5).

## Design tokens
| Token | Colour | Use |
|---|---|---|
| `ink-950` | Near-black `#05070F` | Page background (`ink-700`–`900` for raised surfaces) |
| `brand-500` | Route blue `#4466E0` | Primary buttons (gradient `brand-400` → `brand-600`) |
| `brand-300` | Light route blue `#93B4FF` | Links, active navigation, icons on dark |
| `accent-500` | Taxi amber `#F59E0B` | Highlights, taxi rank markers, "use my location" (`accent-300` for amber text) |
| `verified-300` | Green `#6EE7A8` | Verified / official badges |
| `caution-300` | Orange `#FDBA74` | Unconfirmed, may be out of date |
| `danger-300` / `danger-700` | Red `#FCA5A5` / `#B91C1C` | Error text / emergency button |
| `info-300` | Sky `#7DD3FC` | Information notes |

Status colours: use the **300** shade for text and icons, and the **400** shade at low opacity for tints (for example `bg-verified-400/10`).
| `info-700` | Sky `#0369A1` | Information messages |

Badges always combine **icon + text + colour**; colour alone never carries meaning.

## Debugging tips
- **Is the bug in the frontend?** Open the same `/api/v1/...` URL in the browser. If the JSON is right, the bug is here.
- Browser DevTools → **Network** → filter `api/v1` shows every request and response.
- Run one test file: `npx vitest run src/app/app.test.tsx`. Watch mode: `npm run test:watch`.
- The map is replaced by a placeholder in unit tests (Leaflet needs a real browser).
