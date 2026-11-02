# Architecture

> Status: **PROPOSED — awaiting approval.** Nothing here is implemented yet.
> Decisions that need your sign-off are collected in [decisions.md](decisions.md).

## 1. The big picture (plain English)

RankUp is **one backend application** (Python) and **one frontend application** (TypeScript/React), sharing **one PostgreSQL database** with the PostGIS extension for maps and distances.

This is called a **modular monolith**: a single deployable app, split inside into clear modules (places, routes, hand signals, reports …). It is much easier to build, test and debug than microservices, and modules can still be split out later if the product grows.

```
 ┌──────────────────────────── Browser / phone ───────────────────────────┐
 │  frontend/  React + TypeScript + Tailwind  (Leaflet map, TanStack Query) │
 └───────────────▲────────────────────────────────────────────┬───────────┘
                 │ HTML/JS/CSS                                │ JSON over HTTPS
                 │                                            │ /api/v1/...
 ┌───────────────┴───────────── nginx (production) ───────────▼───────────┐
 │  serves built frontend files      proxies /api → backend               │
 │  sets security headers (CSP, HSTS…)  request size limits               │
 └────────────────────────────────────────────────────────────┬───────────┘
                                                              │
 ┌──────────────────────── backend/  Django + DRF ────────────▼───────────┐
 │  accounts │ places │ taxi_routes │ hand_signals │ pickup_notices │      │
 │  safety   │ reports │ geo (areas + geocoding) │ audit │ core            │
 └──────┬──────────────────────────┬─────────────────────────┬───────────┘
        │ SQL (ORM, parameterised) │ rate-limit counters      │ HTTPS (fixed URLs only)
 ┌──────▼───────────┐     ┌────────▼──────┐       ┌───────────▼─────────────┐
 │ PostgreSQL 16    │     │ Redis         │       │ External providers       │
 │ + PostGIS        │     │ (cache/limits)│       │ geocoder, map tiles,     │
 └──────────────────┘     └───────────────┘       │ email (behind interfaces)│
                                                  └─────────────────────────┘
```

## 2. Technology stack

You asked for **Python, TypeScript, JavaScript and Tailwind CSS**. This replaces the Java/Spring Boot backend in the master prompt.

| Layer | Choice | Why |
|---|---|---|
| Backend language | **Python 3.12** | Your choice |
| Backend framework | **Django 5.2 LTS + Django REST Framework** *(recommended; see decision D1)* | Built-in secure sessions, CSRF protection, Argon2 password hashing, migrations and an ORM that uses parameterised queries. Less security code written by hand means fewer places for mistakes. |
| Geospatial | **GeoDjango + PostGIS** | Distance searches ("ranks within 5 km") run inside the database with spatial indexes |
| API documentation | **drf-spectacular** (OpenAPI 3) | Generates the API contract that the frontend types are built from |
| Database migrations | Django migrations | Built into Django (does the job Flyway would do in Java) |
| Database | **PostgreSQL 16 + PostGIS 3** | As specified |
| Cache and rate limits | **Redis** *(see D4)* | Rate-limit counters shared by all backend processes |
| Frontend | **React 18 + TypeScript + Vite** | As specified |
| Styling | **Tailwind CSS** | Your choice |
| Routing / data | React Router, TanStack Query | As specified |
| Maps | **Leaflet** (react-leaflet) + OpenStreetMap-compatible tiles *(see D5)* | Free and open; the provider can be swapped |
| JavaScript | Build/tool config (Vite, Tailwind, ESLint, Playwright) | TypeScript is used for all application code |
| Backend tests | pytest, pytest-django, factory_boy | |
| Frontend tests | Vitest, React Testing Library, MSW (mock API), Playwright (browser and mobile) | |
| Security tooling | Bandit, Semgrep, pip-audit, npm audit, gitleaks, OWASP ZAP baseline | SAST, dependency scanning, secret scanning, DAST |
| Containers / CI | Docker, Docker Compose, GitHub Actions | As specified |

## 3. Repository layout (two working directories)

All code lives in **two directories** so you can debug one side at a time. Shared documentation lives in `docs/`.

```
RankUp/
├── backend/        ← everything Python: API, database models, migrations, backend tests
├── frontend/       ← everything TypeScript: UI, map, pages, frontend tests
├── docs/           ← architecture + one .md file per feature (docs/features/)
├── docker-compose.yml        (added in Phase 2)
├── .github/workflows/        (added in Phase 2)
├── AGENTS.md / CLAUDE.md     ← rules every AI agent (Codex and Claude) must follow
└── README.md
```

**Debugging tip:** if a page shows wrong data, open the API URL directly in the browser (for example `/api/v1/places/nearby?...`).
- The JSON is wrong → the bug is in `backend/`.
- The JSON is right but the screen is wrong → the bug is in `frontend/`.

### 3.1 Backend layout

```
backend/
├── config/                 Django settings (base / dev / test / prod), urls.py, wsgi.py
├── apps/
│   ├── core/               shared building blocks: verification fields, data sources,
│   │                       permissions, error format, pagination, rate-limit helpers
│   ├── accounts/           users, sessions, login, MFA, password reset, saved places
│   ├── geo/                areas (suburbs, townships, landmarks), geocoding provider interface
│   ├── places/             transport categories + transport places (ranks, stops, stations…)
│   ├── taxi_routes/        operators, routes, route variations, route stops
│   ├── hand_signals/       gestures + signal guides
│   ├── pickup_notices/     e-hailing pickup information
│   ├── safety/             safety notices, emergency contacts, (later) trip sharing
│   ├── reports/            community reports + moderation workflow
│   └── audit/              append-only audit log + usage statistics
├── fixtures/dev/           CLEARLY LABELLED fake development data (never loaded in production)
├── tests/                  cross-module tests (security, end-to-end API flows)
├── requirements/           base.in / dev.in → locked .txt files with hashes
├── Dockerfile
└── manage.py
```

Every app inside `apps/` has the same shape, so once you know one you know them all:

| File | What it does (plain English) |
|---|---|
| `models.py` | Database tables, written as Python classes |
| `serializers.py` | Converts between JSON and Python, and **validates input**. Input and output serializers are separate, so a user can never set a field like `role` or `verification_status` by sneaking it into a request (this stops "mass assignment"). |
| `selectors.py` | Functions that **read** data (for example "find ranks within 5 km") |
| `services.py` | Functions that **change** data and enforce business rules (for example "a signal guide cannot be published without a source"). They also write the audit log. |
| `views.py` | API endpoints. They stay thin: check permissions, call a selector or service, return JSON. |
| `permissions.py` | Who can do what. This is checked on the **server**, always. |
| `urls.py` | Maps URLs to views |
| `tests/` | Tests for this module |

### 3.2 Frontend layout

```
frontend/
├── src/
│   ├── app/                router, providers (TanStack Query), app shell, navigation
│   ├── api/
│   │   ├── schema.d.ts     GENERATED from the backend OpenAPI file. Never edit by hand.
│   │   ├── client.ts       one fetch wrapper: cookies, CSRF header, error handling
│   │   └── queries/        TanStack Query hooks per feature (useNearbyPlaces, …)
│   ├── components/ui/      design system: Button, Card, Badge, VerificationBadge, Sheet…
│   ├── components/map/     MapView, markers, category icons, map/list toggle
│   ├── features/
│   │   ├── home/  nearby/  ranks/  routes/  signals/  ehailing/
│   │   ├── safety/  reports/  account/  admin/
│   ├── hooks/              useGeolocation, useMediaQuery…
│   ├── lib/                formatting (distance, dates), constants
│   └── styles/             Tailwind entry + design tokens
├── tests/e2e/              Playwright tests (desktop + mobile viewports)
├── public/
├── index.html, vite.config.ts, tailwind.config.js, package.json, Dockerfile
```

## 4. How the two sides stay in sync (contract first)

You will use Codex and Claude, so both agents must work from the **same API contract**:

1. Endpoints and fields are first agreed in [api-contracts.md](api-contracts.md).
2. The backend implements them. `drf-spectacular` exports `backend/openapi.yaml`.
3. `openapi-typescript` generates `frontend/src/api/schema.d.ts` from that file.
4. CI fails if `schema.d.ts` is out of date or if the frontend calls a field that does not exist.

As a result, a backend change that breaks the frontend is caught at build time, not by a user.

## 5. Example request flow: "Use my current location"

1. The user taps **Use my current location**. The browser asks for permission. Nothing happens without consent.
2. `useGeolocation()` gets the coordinates. If the user says no, the search box is focused instead.
3. `useNearbyPlaces({lat, lng, radius, categories})` calls `GET /api/v1/places/nearby`.
4. Backend `views.py` validates: latitude and longitude are within range, radius is ≤ the server maximum, categories are known. Everything is rate limited.
5. `selectors.nearby_places()` runs a PostGIS `ST_DWithin` query on a spatially indexed column, sorted by distance.
6. Only published, non-fixture records are returned in production. Each record includes its `verification` block.
7. The user's coordinates are **not stored and not logged**.
8. The frontend shows the results on the map and in a distance-sorted list.

## 6. Environments

| | Development | Production |
|---|---|---|
| Run with | `docker compose up` (PostGIS, Redis, backend, Vite dev server, Mailpit for test emails) | nginx + gunicorn + PostGIS + Redis containers |
| Data | Dev fixtures allowed (`is_dev_fixture = true`) | **Startup refuses to run if any fixture rows exist** |
| Origin | The browser only talks to Vite on :5173, which **proxies** `/api` to Django. One origin, so no CORS is needed (`CSRF_TRUSTED_ORIGINS` allows :5173). | Same domain for frontend and API, so no CORS is needed |
| Secrets | `.env` (git-ignored), `.env.example` committed | Environment variables / secret store |
| Django built-in admin | Enabled for developers | Disabled (our own admin dashboard is used) |

> **Windows note:** GeoDjango needs the GDAL/GEOS system libraries, which are painful to install on Windows. Running the backend inside Docker avoids that, so it is the recommended way to develop on your machine.

## 7. Rules that hold everywhere

- **No invented transport data.** Every place, route, signal guide and notice has a `source`, a `verification_status` and a `last_verified_at`. See [features/12-data-sources-and-verification.md](features/12-data-sources-and-verification.md).
- **Dev fixtures are labelled** with `is_dev_fixture = true`, shown with a visible "TEST DATA" badge, and blocked in production.
- **No transport data hard-coded in the frontend.** It always comes from the API.
- **Permissions are enforced on the backend.** Hiding a button is only for convenience.
- **External providers sit behind interfaces** (`GeocodingProvider`, `EmailProvider`, tile URL in config), so they can be swapped without rewriting modules.
