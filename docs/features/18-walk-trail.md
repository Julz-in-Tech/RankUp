# 18 — Walk trail

## What it does
Records a walk while the page is open: the path on the map, distance, time, whether you seem to be **walking or in a vehicle**, and **Guide me back**, a walking route from where you are to where you started (roadmap item 4).

## Privacy (why this needs no change to D15)
- GPS is watched **only** between **Start walk** and **Stop** (or leaving the page); the screen is kept awake if the phone allows.
- The trail lives in the page's memory. It is **never saved and never sent**. **Stop** shows a summary; leaving the page forgets it.
- Only **Guide me back** sends two points (here and the start) to our backend, exactly like walking directions to a rank (D19).
- Saving walks to an account would change D15 and needs a POPIA review first: **not built**.

## How it works
`frontend/src/lib/walkTrail.ts` (pure, tested):
- Fixes less accurate than **50 m** are dropped (GPS jumps near tall buildings).
- Moves under **5 m** are treated as standing still.
- Speed is measured over the last minute: under 1 km/h is standing still, 15 km/h or more is a vehicle, anything else is walking. One GPS jump can't change the answer.

`frontend/src/features/walk/useWalkTrail.ts` (watchPosition, wake lock, guide back), `WalkTrailPage.tsx`. The map draws the trail as a sand line (`MapView` `trail` prop).

## Tests
`src/lib/walkTrail.test.ts` (filtering, distance, walking vs vehicle); `src/features/features.test.tsx` (records a walk, shows ~100 m, sends no coordinates, stops watching on Stop).

## Status
✅ Frontend done · ✅ Tested (2026-11-26). No backend.
