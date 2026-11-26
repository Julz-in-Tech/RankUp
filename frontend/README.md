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
A **map pin** (finding your place) holding two **rank chevrons pointing up** ("rank" + "up"): a sand pin with clay chevrons on a plum tile.
Files: `public/logo.svg` (full logo), `public/favicon.svg` (browser tab icon), `src/components/brand/Logo.tsx` (in the app).

## How the frontend talks to the backend
1. The browser only ever talks to **one address** (`http://localhost:5173` in development).
2. Vite forwards anything under `/api` to Django (port from `BACKEND_PORT` in the root `.env`). In production nginx does the same job.
3. Same address = cookies stay first-party and **no CORS setup is needed**.
4. When the backend API changes: `npm run api:types` regenerates `src/api/schema.d.ts`, and TypeScript shows every place that needs updating. CI fails if you forget.

## Look and feel: Aubergine & Sand
RankUp has **one** look, chosen by the owner on 2026-11-26 from three options shown side by side: dark plum with a soft mauve accent, clay-coloured rank pins and warm sand text. **No blue, no bright green, no pure white.** There is no light/dark switch, so never add `dark:` classes.
- Flat colour only: no gradients or neon glows on buttons. Panels are quiet frosted glass (a faint sand fill, a hairline border and a little blur).
- `white` is redefined in `tailwind.config.js` as the sand off-white `#ECE4DA`, so `bg-white/5`, `border-white/10` and `text-white` all follow the palette. Never hard-code `#FFFFFF`.
- Use the shared classes in `src/index.css` instead of picking colours by hand:

| Class | Use |
|---|---|
| `.glass` / `.surface` | Any panel or tile (add your own padding and rounding) |
| `.glass-solid` | Things that float over content: menus, map overlays, sheets |
| `.card` | A panel with standard padding |
| `.input` | Text inputs, selects and text areas |
| `.btn-primary` / `.btn-secondary` / `.btn-ghost` / `.chip` / `.link` | Buttons, filter chips and links |

- Text tokens: `fg` (headings), `fg-2` (body, secondary), `fg-3` (hints); `line` for hairline borders; `.num` for numbers that line up.
- The street map tiles are inverted and tinted plum with a CSS filter (`.rankup-tiles-dark` in `src/index.css`). The tile provider itself is unchanged (decision D5).
- Map pin colours live in `src/components/map/categoryStyle.tsx` (transport types) and `alertStyle.tsx` (live alerts).

## Design tokens
| Token | Colour | Use |
|---|---|---|
| `ink-950` | Dark plum `#19151B` | Page background (`ink-700`–`900` for raised surfaces and chrome) |
| `fg` / `fg-2` / `fg-3` | Sand `#ECE4DA` / `#B5AAA3` / `#8F8480` | Text: headings / body / hints |
| `brand-500` | Mauve `#A7708F` | Primary buttons (dark text on top) |
| `brand-300` | Light mauve `#D3A2BD` | Links, active navigation, icons |
| `accent-500` | Clay `#C98C62` | Taxi rank pins, the Report button, "show my location" (`accent-300` for clay text) |
| `verified-300` | Olive `#C9C59A` | Verified / official badges |
| `caution-300` | Amber `#E6C07C` | Unconfirmed, may be out of date, live alerts |
| `danger-300` / `danger-600` | Brick `#E39087` / `#AC3D36` | Error text / emergency button |
| `info-300` | Lavender grey `#C4BBD3` | Information notes |

Status colours: use the **300** shade for text and icons, and the **400** shade at low opacity for tints (for example `bg-verified-400/10`).

Badges always combine **icon + text + colour**; colour alone never carries meaning.

## Debugging tips
- **Is the bug in the frontend?** Open the same `/api/v1/...` URL in the browser. If the JSON is right, the bug is here.
- Browser DevTools → **Network** → filter `api/v1` shows every request and response.
- Run one test file: `npx vitest run src/app/app.test.tsx`. Watch mode: `npm run test:watch`.
- The map is replaced by a placeholder in unit tests (Leaflet needs a real browser).
