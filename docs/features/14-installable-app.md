# 14 — Installable app (PWA) and offline

## What it does
RankUp can be **installed** on a phone or computer like an app (its own icon, opens full screen without the browser bar) and **opens without a connection**.
- **Android / Chrome / Edge:** the browser offers *Install app* (or menu → *Install RankUp* / *Add to Home screen*).
- **iPhone (Safari):** Share → *Add to Home Screen*.
- Long-pressing the installed icon offers shortcuts: *Find a taxi rank*, *Nearby transport*, *Safety centre*.
- When the connection drops, a banner says so: *"You're offline. Pages you've opened still work, but search and maps need a connection."*

## What works offline
| Works offline | Needs a connection |
|---|---|
| Opening the app, moving between pages, Help & FAQ, safety tips, the emergency guidance | Search, nearby places, place details, maps |

## How it works
| File | Job |
|---|---|
| `frontend/public/manifest.webmanifest` | App name, colours, icons and shortcuts |
| `frontend/public/icons/*.png` | Icons rendered from the RankUp logo (192/512, a *maskable* 512 for Android's icon shapes, 180 for iPhone) |
| `frontend/public/sw.js` | The **service worker**: a small script the browser runs in the background |
| `frontend/src/pwa.ts` | Registers the service worker (production builds only) and `useIsOffline()` for the banner |

The service worker saves the app (`index.html` and the `/assets/*` files it starts with). Pages load from the network first; offline, the saved app is used. After every successful page load it refreshes its saved copy and drops files from older versions, so a new deployment reaches users on their next visit.

No new packages: the service worker is hand-written (about 90 lines), because the usual plugin does not support this project's Vite version yet.

## Privacy and safety rules
- **API answers are never saved** by the service worker. Transport information must be current, and nothing location-related is stored on the device. (`/api/*` requests always go to the network.)
- **Map tiles are never saved** (OpenStreetMap's tile policy, decision D5).
- The service worker only handles requests to RankUp's own address.
- On Vercel, `sw.js` is served with `Cache-Control: no-cache` (see `vercel.json`), so browsers always check for a new version.

## Changing the service worker
If you edit `public/sw.js`, change the `CACHE` name inside it (for example `rankup-v2`). The old saved files are then deleted when the new version activates.

## Tests
- Frontend unit test: the offline banner appears when the connection drops and disappears when it returns.
- Checked by hand (2026-11-03) in Chrome against the production build with the production security headers: the service worker activates and controls the page; it saves `/`, the JS/CSS assets, the manifest and an icon (and no API responses); with the network switched off, `/help` opens and shows the offline banner.
- Not unit tested: the service worker itself (browser-only). Playwright tests are planned (roadmap Phase 3).

## Status
✅ Frontend done · ✅ Tested (unit + manual browser check).
