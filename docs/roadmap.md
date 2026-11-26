# Phased Development Plan

Each phase ends with a **checkpoint**: tests run (with real results reported), docs updated, and your review before the next phase starts.
Small, reviewable pull requests: roughly one feature slice (backend + tests, then frontend + tests) per PR.

## Phase 1 — Product and architecture *(this phase)*
- [x] Inspect the repository (contained only README + LICENSE)
- [x] Architecture, stack and folder layout → [architecture.md](architecture.md)
- [x] Database schema → [database.md](database.md)
- [x] API contracts → [api-contracts.md](api-contracts.md)
- [x] Threat model → [threat-model.md](threat-model.md)
- [x] One document per feature → [features/](features/)
- [x] Approval of [decisions.md](decisions.md): all approved 2026-11-02

## Phase 2 — Backend foundation and features
1. ✅ Scaffolding: Django project, settings per environment, Docker Compose (PostGIS, Redis), GitHub Actions (lint, tests, schema, deploy check, Bandit, pip-audit, gitleaks, Semgrep), pre-commit hooks. *Mailpit is added with step 3, when emails are first sent.*
2. ✅ `core`: verification model, data sources, problem+json errors, pagination, default rate limits, log redaction, production fixture guard. *Custom user model created early because Django requires it before the first migration.*
3. ✅ `accounts`: register, verify email, login, logout, password reset, sessions, MFA, roles *(2026-11-26, D24)*
4. ✅ `audit`: audit log + `record_action` helper *(2026-11-12; the INSERT/SELECT-only database grant is not set up yet)*
5. ✅ `geo` + `places`: categories, areas, places, **nearby search with PostGIS**, text search, labelled test-data loader *(built early, together with the frontend, on request)*
6. 🟡 `taxi_routes`: ✅ route search *(2026-11-12)*; variations, stops, operators planned
7. `hand_signals`: gestures, guides, publish rules
8. ✅ `pickup_notices`, `safety`: notices, emergency contacts *(2026-11-12, sourced data)*
9. ✅ `reports`: submission + moderation state machine *(2026-11-12; staff API waits for accounts + MFA)*
9b. ✅ `alerts`: live community alerts, "like Waze" *(2026-11-12, D21, features/17)*
10. Labelled dev fixtures + OSM import command (`manage.py import_osm --region gauteng`)
11. OpenAPI export checked into the repo

**Checkpoint:** all backend tests pass in CI, including the security tests listed in the threat model.

## Phase 3 — Frontend *(started early on request, 2026-11-02)*
- ✅ Vite + TypeScript + Tailwind, RankUp logo and design tokens, app shell (desktop nav, mobile bottom bar, emergency button), API client with generated types, Home, Nearby, Rank Finder, Place detail. Remaining pages show an honest "coming soon".
- ⏳ Playwright browser tests (mobile + desktop) not set up yet.

1. Vite + TypeScript + Tailwind scaffolding, design tokens, UI component library
2. App shell: desktop top navigation, mobile bottom navigation, emergency button
3. API client + generated types + TanStack Query hooks
4. Home → Nearby (map + list) → Taxi Rank Finder → Route Finder → Hand Signal Guide → E-hailing → Safety Centre → Account

**Checkpoint:** component tests + Playwright tests on mobile and desktop viewports.

## Requested on 2026-11-02 (in this order, each with a review checkpoint)
1. ✅ **Real places:** Johannesburg ranks, Park Station, Rosebank Gautrain and Rea Vaya stations from OpenStreetMap, plus 3 unmapped placeholders (see features/12).
2. ✅ *(2026-11-26)* **Accounts + access rules + first-login tour.** Sign up, log in, log out, password reset (D2 sessions). Without an account, only *finding the nearest rank* and *searching places* work; Emergency and the safety centre stay open to everyone. Other features need sign-in. After the first login, a short tour of pop-ups with **Next** and a small **×** to exit.
   **Testing stage:** a backend setting (for example `SIGN_IN_REQUIRED`, **off by default**) keeps every feature open without signing in while the app is being tested. It is switched on at launch. The rule is enforced in the backend, never only hidden in the frontend (AGENTS.md).
3. **Hand signals from published research**, with the source cited on every guide.
4. ✅ *(on-device version, 2026-11-26; saving to an account still needs D15/POPIA)* **Walk trail + walking / in-a-car detection.** Records the walk, shows the distance and guides you back to the start. Saved to the user's account, which **changes D15 ("no live tracking")** and needs a POPIA privacy review; to be written up as a new feature doc and decision first. Works only while the app is open (web app limit).
5. 🟡 *(Gautrain loaded 2026-11-26; Rea Vaya site unreachable; taxis need a source)* **Fares:** official published fares (Gautrain, Rea Vaya, Putco); taxi fares only with a recorded source. Needs routes (feature 04).
6. ✅ **AI assistant "Ask RankUp"** (features/16, D20): Claude answering only from RankUp's data; first owner-reported routes (Bree, Noord/MTN → Rosebank). Runs in the free no-AI mode now; AI answers switch on with `ANTHROPIC_API_KEY`.
7. ✅ **Installable app (PWA) + offline banner** (features/14). ✅ **Collapsible desktop sidebar.**
8. ✅ **Map views (street, satellite, hybrid, terrain), full-screen map, "find me", walking route and turn-by-turn guidance** (features/15, D19). Production routing and imagery providers: Phase 6.

## Phase 4 — Administration dashboard
Report queue, content management (places, routes, guides, notices), verification actions, user and role management, audit-log viewer, stats.

## Phase 5 — Integration
End-to-end user journeys against the real backend in Docker: location allowed / denied, search, route → signal guide, report → moderation → notice, MFA staff login.

## Phase 6 — Security and release
ZAP scan, fix critical and high findings, dependency review, backup and restore test, privacy review (POPIA checklist), accessibility audit (axe + manual screen reader check), deployment guide, `SECURITY.md`, `PRIVACY.md`.

## Later (after v1)
Trip sharing (D15) · evidence uploads (D9) · offline place details (PWA basics done, see features/14) · other provinces · Afrikaans, isiZulu, Sesotho and other languages.
