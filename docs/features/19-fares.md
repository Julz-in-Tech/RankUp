# 19 — Fares

## What it does
Shows what a trip costs, **only from fares the operator publishes itself** (roadmap item 5). Pick two stations to see the **peak** and **off-peak** fare, which one applies right now, the operator's rules, the **effective date** and a link to the **official source**.

## Data loaded (2026-11-26)
| Operator | Source | Status |
|---|---|---|
| **Gautrain** | Official fares sheet "Fares Effective 1 September 2026" (linked from gautrain.co.za's fare calculator). Pay-As-You-Go single train fares, 10 stations, 45 pairs, peak and off-peak | ✅ Loaded |
| Rea Vaya | reavaya.org.za could not be reached (broken TLS certificate) | ❌ Not loaded: no unverified figures shown |
| Minibus taxis | Reported by the RankUp team (11 fares, 26 Nov 2026) and by passengers after moderator approval (D25) | ✅ Shown, labelled "Reported – not confirmed" with the date |

The Gautrain table was extracted from the PDF by a script that **refuses to write data unless every fare is the same in both directions**, in both the peak and off-peak tables; all 45 pairs passed. Spot checks against the sheet: Park–Rosebank R38 peak / R30 off-peak; trips to OR Tambo cost the same at all times. High-peak ("red") fares are suspended by Gautrain on trial and are not shown.

## Minibus-taxi fares (D25, 2026-11-26)
- **Owner-reported:** in `backend/apps/taxi_routes/data/routes.json` (`fare_rand`, `fare_reported_on`), loaded by `import_routes` as approved fares. The routes they belong to were added too (owner-reported, D20). **MTN Taxi Rank is a different rank from Noord Taxi Rank** (owner, 2026-11-29; until then MTN was wrongly stored as an alias of Noord, following OpenStreetMap's `alt_name`). MTN is an unmapped placeholder until someone maps it, and so is the **Wanderers Bus Terminal**.

| From | To | Fare |
|---|---|---|
| Bree Street Taxi Rank | Honeydew | R23 |
| Bree Street Taxi Rank | Cresta | R20 |
| MTN Taxi Rank | Rosebank | R19 |
| MTN Taxi Rank | Sandton | R22 |
| MTN Taxi Rank | Midrand | R26 |
| MTN Taxi Rank | Pretoria | R50 |
| MTN Taxi Rank | Centurion | R45 |
| MTN Taxi Rank | Eastgate | R19 |
| MTN Taxi Rank | Bryanston | R22 |
| Wanderers Taxi Rank | Krugersdorp | R26 |
| Wanderers Bus Terminal | Groblersdal (Limpopo) | R270 |

- **Passengers:** Fares page → **Add a fare you paid** (rank, destination, amount R1–R2 000). Saved as *pending*; moderators approve or reject it in the dashboard (**Taxi fares** tab). An approved fare is linked to the matching route and becomes the route's fare if it is the newest.
- Shown on route cards ("R22 · fare reported 26 Nov 2026 · not confirmed, check with the driver") and in the Fares page list, searchable by destination.

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/fares/` (`models.py` FareTable/Fare, `import_fares` command, `data/gautrain_fares.json`, `GET /fares`, `GET/POST /fares/taxi`); taxi fares: `backend/apps/taxi_routes/` (`TaxiFare` model, `fare_services.py`); review: `backend/apps/staff/` (`/admin/taxi-fares`) |
| Frontend | `frontend/src/features/fares/FaresPage.tsx` (`isGautrainPeak` follows the operator's published times), `TaxiFares.tsx` (list + add form); route cards in `features/routes/RouteFinderPage.tsx`; review tab in `features/admin/AdminPage.tsx` |

## Rules
- The import refuses any table whose source is not `official` or `operator`.
- Every table shows its effective date and source; only the newest table per operator and product is served.
- When Gautrain publishes a new sheet: add a new data file with the new `effective_from` and run `python manage.py import_fares`.

## Tests
`apps/fares/tests/test_fares.py` (import, idempotent, 45 pairs, source, OR Tambo flat, off-peak ≤ peak); `apps/taxi_routes/tests/test_taxi_fares.py` (owner fares on routes, pending until approved, audited review, 409 on double review, bad amounts, ranks only, 5 per day); `src/features/fares/fares.test.ts` (peak windows); `src/features/features.test.tsx` (page shows fares, source link, taxi note).

## Status
✅ Backend done · ✅ Frontend done · ✅ Tested (2026-11-26): Gautrain official fares, owner-reported taxi fares, passenger fare submissions with moderation (D25). Gautrain bus fares and parking are on the same sheet but not loaded yet.
