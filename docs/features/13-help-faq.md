# 13 — Help & FAQ

## What it does
Answers the first questions of someone who has just moved to Johannesburg and gets around without a car: how ranks work, whether taxis have timetables, how to find the right taxi, and how to pay. Page: `/help` ("Help & FAQ" in the navigation). It links to the safety tips (feature 07).

## Rules
- **General guidance only.** No specific routes, lanes, fares or timetables are claimed. Those come from the API once verified (features 04, 05 and the planned fares feature).
- Examples must be Johannesburg places and phrased as a question to ask (for example "Which lane for Soweto?"), never as a fact about a rank.
- Every answer about choosing a taxi repeats: **confirm the destination with the driver before you get in.**

## Where the code lives
`frontend/src/features/help/HelpPage.tsx` (questions are a list at the top of the file). Uses native `<details>` elements, so it works with the keyboard and screen readers without extra code.

## Access
Public (no sign-in needed), like the safety centre.

## Tests
Frontend: the page renders, and opening a question shows its answer (`src/app/app.test.tsx`).

## Status
✅ Frontend done · ✅ Tested.
