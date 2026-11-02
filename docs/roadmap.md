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
3. `accounts`: register, verify email, login, logout, password reset, sessions, MFA, roles
4. `audit`: audit log + service helper
5. ✅ `geo` + `places`: categories, areas, places, **nearby search with PostGIS**, text search, labelled test-data loader *(built early, together with the frontend, on request)*
6. `taxi_routes`: routes, variations, stops, route search
7. `hand_signals`: gestures, guides, publish rules
8. `pickup_notices`, `safety`: notices, emergency contacts
9. `reports`: submission + moderation state machine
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

## Phase 4 — Administration dashboard
Report queue, content management (places, routes, guides, notices), verification actions, user and role management, audit-log viewer, stats.

## Phase 5 — Integration
End-to-end user journeys against the real backend in Docker: location allowed / denied, search, route → signal guide, report → moderation → notice, MFA staff login.

## Phase 6 — Security and release
ZAP scan, fix critical and high findings, dependency review, backup and restore test, privacy review (POPIA checklist), accessibility audit (axe + manual screen reader check), deployment guide, `SECURITY.md`, `PRIVACY.md`.

## Later (after v1)
Trip sharing (D15) · evidence uploads (D9) · offline / PWA support · other provinces · Afrikaans, isiZulu, Sesotho and other languages.
