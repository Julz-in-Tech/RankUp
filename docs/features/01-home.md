# 01 — Home Page

## What it does
The home page **is a map** (changed on the owner's request, 2026-11-12). It shows where you are and the **taxi ranks within 10 km**, with the rest of the app one tap away along the bottom of the screen.

## User journey
1. The app opens on the map and **asks for your location straight away** (decision D22). A blue **pin** marks exactly where you are, with a faint ring showing how accurate the device's fix is ("pin accurate to about 20 m"). If you say no, or your position can't be found, the map shows the ranks around **Johannesburg CBD**, explains why, and offers **Try again** and search.
2. A search box floats at the top: type an area ("Sandton", "Soweto"…) and the map moves there and shows its ranks. Recent searches appear as chips under the box (this device only, decision D10) with a **Clear** button.
3. A status line says how many ranks are shown and where ("8 taxi ranks within 10 km of you").
4. **Rank pins** (owner's reference, 2026-12-07): each taxi rank is a round pink pin with a minibus, and its name sits beside it on the home map (`showLabels` on MapView).
5. **Tap a rank pin** (owner's request, 2026-12-07): a card shows the rank's name and distance, then **where its taxis go and the fare for each**: one row per destination, a big pink destination button next to its fare (approved passenger-reported fares, D25, labelled "Reported fares. Check with the driver."), and one **Walk there** button. A rank with no fares says "No fares yet. Ask the rank marshal." The card opens as a bottom sheet just above the tab bar; the Report and Ask RankUp buttons step aside while it is open. (`features/home/RankCard.tsx`, `useRankFares` → `GET /fares/taxi?origin_place_id=`).
6. **Navigation.** On a phone the bottom bar has four tabs on every page: **Home · Services · Alerts · Account**. Services is a grid of every other feature. On tablets and desktops a row of pills over the map lists Taxi Ranks · Nearby Transport · Taxi Routes · Walking Trails · Live Alerts · E-hailing · Stop a Taxi · Fares · Safety Centre.
6. **Map view** switcher in the top-right corner: Street, Satellite, Hybrid, Terrain, plus "find me". The full-screen button is hidden here because the home map already fills the screen. (Shared with every other map, feature 15.)

Kept deliberately simple on phones (owner's request, 2026-11-12): one search box, one short status line ("5 taxi ranks within 10 km of you"), two map buttons, one bottom bar. The pin's accuracy is shown as a ring (and in the pin's tooltip), not as text.

## Where the code lives
| Side | Path |
|---|---|
| Frontend | `frontend/src/features/home/HomePage.tsx` (one file). Map: `frontend/src/components/map/MapView.tsx` (`onFindMe`/`locating` let the page own the location request; `userPosition`/`userAccuracyM` draw the "You are here" pin and accuracy ring). Hook: `useGeolocation({ highAccuracy: true })`. Default centre: `components/map/defaults.ts`. The app shell drops its page padding and footer on `/` and uses the same four phone tabs as every page (`BOTTOM_NAV` in `navigation.ts`). |
| Backend | No home-specific code. It reuses `places` and `geo`. |

## Data
Nothing new. Recent searches live in `localStorage` under `rankup.recentSearches` (area names and ids only, max 5).

## API
`GET /places/nearby?categories=taxi_rank&radius_m=10000`, `GET /areas/search`.

## Rules and safeguards
- **Changed by D22 (2026-11-12):** the home map requests the device position when it opens (high accuracy, no cached fix). Every other page still asks only after a tap. The position is kept in memory only (`OriginContext`), never stored, and sent nowhere except as the `nearby` query.
- The page works fully without location access (CBD default + search).
- **Requests on open (performance fix, 2026-11-29):**
  - While the first GPS fix is on its way, nothing is requested ("Finding where you are…"). Ranks and alerts are then loaded once, for your real position.
  - The CBD fallback is used only after location is denied, unavailable, timed out (20 s) or unsupported. It is requested once, and it stays on screen while **Try again** searches.
  - A new fix within 50 m of the current one moves only the pin: no new requests and no map jump.
  - The map and the status line only show ranks loaded for the current place. While another place's ranks load, the status says "Finding taxi ranks near …", never "within 10 km of you" with the old area's ranks.
  - Tests: `frontend/src/app/app.test.tsx` ("location and requests on open").
- Loading, empty and error states are shown in the status line, so a failed request never blanks the map.
- No transport data is hard-coded: ranks come from the API with their verification labels.

## Security and privacy
- Recent searches never store coordinates.
- localStorage access is wrapped in try/catch (private browsing can block it).
- Your location is kept in memory only (`OriginContext`) and never sent anywhere except as the `nearby` query.

## Tests
`frontend/src/app/app.test.tsx` ("home page (map)"): the position is requested once on open with high accuracy and the ranks around it load; the phone bottom bar shows Home · Services · Alerts · Account; Services lists every feature as a tile; `features/home/RankCard.test.tsx` checks the rank card lists destinations and fares for that rank only; denied location falls back to the CBD with a message and **Try again**; searching an area moves the map and stores the recent search. Map pins are checked in the browser only (Leaflet is not unit tested).

## Status
✅ Frontend done · ✅ Tested (map home, 2026-11-12). Safety notices preview was dropped from this page: notices live in the Safety Centre (feature 07).
