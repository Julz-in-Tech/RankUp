# 01 — Home Page

## What it does
The home page is the first screen. It asks **"Where are you going today?"** and gives one-tap access to the main tasks: find a rank, find transport, learn how to stop a taxi, and check pickup restrictions.

## User journey
1. The user opens the app and sees the search bar and a **Use my current location** button.
2. They either type a destination ("Sandton", "Cosmo City"…) or tap the location button.
3. Shortcut cards: **Find a Taxi Rank · Find Transport · How to Stop a Taxi · Check Pickup Restrictions**.
4. If location is allowed: a small "Nearby" preview (the 3 closest places) with a "See all" link.
5. Current safety notices for the user's area (if any).
6. Recent searches (stored only on this device; see decision D10), with a **Clear** button.

The placeholder examples in the search bar (Johannesburg CBD, Cosmo City, Sandton, Alexandra, Braamfontein, Soweto) are **typing hints only**. They are not claims that routes exist.

## Where the code lives
| Side | Path |
|---|---|
| Frontend | `frontend/src/features/home/` — `HomePage.tsx`, `ShortcutGrid.tsx`, `NearbyPreview.tsx`, `RecentSearches.tsx` |
| Shared | `frontend/src/components/search/LocationSearchBar.tsx` (reused by Nearby, Ranks and Routes) |
| Backend | No home-specific code. It reuses the `places`, `geo` and `safety` endpoints. |

## Data
Nothing new. Recent searches live in `localStorage` under `trf.recentSearches` (area names only, max 5).

## API
`GET /areas/search`, `GET /places/nearby` (preview, `page_size=3`), `GET /safety/notices`.

## Rules and safeguards
- Location is only requested when the user taps the button. **Never on page load.**
- The page must work fully without location access.
- Every network section has its own loading, empty and error state, so one failing request never blanks the whole page.

## Security and privacy
- Recent searches never store coordinates.
- Reading and writing localStorage is wrapped in try/catch (private browsing can block it).

## Tests
- Component: renders without location; the shortcut links go to the right routes; clearing recent searches works.
- Location: granting permission shows the preview; denying it shows a friendly message and focuses search.
- Playwright: layout at 360 px, 768 px and 1280 px wide.

## Status
✅ Frontend done. Safety notices preview waits for feature 07.
