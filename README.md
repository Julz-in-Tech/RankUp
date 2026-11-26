<p align="center"><img src="frontend/public/logo.svg" alt="RankUp" width="260"></p>

# RankUp

RankUp is a location-aware public-transport discovery and passenger-safety platform. It helps people understand which transport options are available around them, how to identify the correct taxi for their destination, and where pickup restrictions or safety concerns have been reported.

> **Status: early development.** Working end to end: a full-screen map home with your location, nearby ranks and live alerts (strikes, police, closures, unsafe spots… reported by passengers, like Waze); taxi rank finder, route finder, e-hailing pickup information, official Gautrain fares, walk trail, safety centre with emergency numbers, private reports, accounts (with two-step verification for staff) and a moderation dashboard. Every record shows its source and how sure we are; development-only places are labelled **TEST DATA**. Not built yet: hand signals (needs a sourced, verified guide). See [docs/roadmap.md](docs/roadmap.md).

## Running the project

The **backend** runs inside Docker, so you do **not** need to install Python, PostgreSQL or GDAL. The **frontend** runs with Node.js on your computer (fast reloading while you edit).

### 1. One-time setup
1. Install **Docker Desktop**, **Git** and **Node.js 20.19 or newer** (check with `node --version`).
2. Start Docker Desktop and wait until it says *Engine running*.
3. Clone the repository and create your local settings file:
   ```bash
   git clone https://github.com/Julz-in-Tech/RankUp.git
   cd RankUp
   cp .env.example .env        # PowerShell: Copy-Item .env.example .env
   ```
   Open `.env` and change `POSTGRES_PASSWORD` to any value you like. `.env` is git-ignored, so never commit it.
   If port 8000 is already used by another app on your computer, set `BACKEND_PORT=8001` (or any free port) in `.env`.
   *On this machine it is set to **8001**, because the PhishGuard project uses 8000.*

### 2. Start the backend
```bash
docker compose up --build -d                                  # PostgreSQL+PostGIS, Redis and the API
docker compose exec backend python manage.py migrate          # create/update the database tables
docker compose exec backend python manage.py import_places      # real Johannesburg ranks and stations (from OpenStreetMap)
docker compose exec backend python manage.py import_routes      # owner-reported taxi routes (labelled "not confirmed")
docker compose exec backend python manage.py import_pickup_notices   # e-hailing pickup notices from a cited news report
docker compose exec backend python manage.py import_emergency_contacts  # national emergency numbers from a government page
docker compose exec backend python manage.py import_fares       # official Gautrain fares (effective 1 Sept 2026)
docker compose exec backend python manage.py load_dev_fixtures   # optional: labelled TEST DATA for the map
```
The first build downloads several hundred MB, so give it a few minutes.
`load_dev_fixtures` adds 6 real Johannesburg area names (for search) and 14 **fake** places named "… (TEST DATA)". Remove them any time with `load_dev_fixtures --remove`.

### 3. Start the frontend
```bash
cd frontend
npm install        # first time only (and after package.json changes)
npm run dev
```
Open **http://localhost:5173**. That's the app. Vite forwards `/api` requests to the backend automatically, using `BACKEND_PORT` from `.env`.
Stop it with `Ctrl + C`. Next time, only `npm run dev` is needed (with Docker running).

### 4. Check that it works
Replace `8000` with your `BACKEND_PORT` if you changed it.

| Open in your browser | What you should see |
|---|---|
| http://localhost:5173 | **The RankUp app** (frontend). Search "Johannesburg CBD" or tap *Use my current location*. |
| http://localhost:8000/api/v1/health | `{"status":"ok"}` |
| http://localhost:8000/api/docs/ | Interactive API documentation (Swagger) |
| http://localhost:8025 | **Mailpit**: every email the app sends in development (sign-up and password-reset links). Nothing is really sent. |
| http://localhost:8000/django-admin/ | Developer admin (dev only). Create a login with `docker compose exec backend python manage.py createsuperuser` |
| http://localhost:5173/admin | **Moderation dashboard.** Sign in at `/account` with a moderator or admin account (the `createsuperuser` account is an admin). The first time, you set up two-step verification with an authenticator app; after that you enter its 6-digit code at every sign-in. |

### 5. Everyday commands
| Task | Command |
|---|---|
| **Frontend:** run all tests | `cd frontend && npm test` |
| **Frontend:** lint + type check | `cd frontend && npm run lint && npm run typecheck` |
| **Frontend:** production build | `cd frontend && npm run build` |
| **Frontend:** update API types after a backend change | `cd frontend && npm run api:types` |
| **Frontend:** dependency audit | `cd frontend && npm audit --audit-level=high` |
| See the backend logs | `docker compose logs -f backend` |
| Run all backend tests | `docker compose run --rm backend pytest` |
| Run one test file | `docker compose run --rm backend pytest apps/core/tests/test_health_and_errors.py -v` |
| Lint and format check | `docker compose run --rm backend sh -c "ruff check . && ruff format --check ."` |
| Auto-fix lint and formatting | `docker compose run --rm backend sh -c "ruff check --fix . && ruff format ."` |
| Create migrations after changing a model | `docker compose exec backend python manage.py makemigrations` |
| Regenerate the API schema file | `docker compose exec backend python manage.py spectacular --file openapi.yaml --validate` |
| Security scan (code) | `docker compose run --rm --no-deps backend bandit -r apps config -x "*/tests/*" -ll` |
| Security scan (dependencies) | `docker compose run --rm --no-deps backend pip-audit` |
| Open a database shell | `docker compose exec db psql -U rankup -d rankup` |
| Stop everything | `docker compose down` |
| Stop **and delete the database** | `docker compose down -v` |

### 6. Adding a Python package
1. Add it, with a version range and a comment saying why, to `backend/requirements/base.in` (runtime) or `dev.in` (tools only).
2. Re-lock (pins exact versions and hashes):
   ```bash
   docker run --rm -v "$(pwd)/backend/requirements:/req" -w /req python:3.12-slim-bookworm sh -c "pip install -q uv && uv pip compile -q --generate-hashes --python-version 3.12 --python-platform linux -o base.txt base.in && uv pip compile -q --generate-hashes --python-version 3.12 --python-platform linux -o dev.txt dev.in"
   ```
   This takes about 30 seconds. In **PowerShell**, use `${PWD}` instead of `$(pwd)`. In **Git Bash**, put `MSYS_NO_PATHCONV=1 ` in front of the command and use `$(pwd -W)`, because Git Bash otherwise rewrites Linux paths such as `/req` into Windows paths.
3. Rebuild: `docker compose up --build -d`.

### 7. Optional: pre-commit hooks
These run secret scanning and lint before every commit: `pip install pre-commit && pre-commit install`.

### Troubleshooting
| Problem | Fix |
|---|---|
| `failed to connect to the docker API` | Docker Desktop is not running. Start it and wait for *Engine running*. |
| `port is already allocated` (8000) | Another program uses port 8000. Set `BACKEND_PORT=8001` in `.env`, then run `docker compose up -d` again. |
| `Dependency on app with no migrations` in the backend logs | A model was added without a migration. Run `makemigrations`, then `docker compose restart backend`. |
| `relation … does not exist` | Run the migrate command from step 2. |
| `Read timed out` during build | Slow connection to PyPI. Run the same command again. |
| App loads but shows "Something went wrong on our side" | The backend isn't running. Start Docker Desktop, then `docker compose up -d`. |
| `Port 5173 is already in use` | Another Vite app is running. Stop it, or close the old terminal. |
| Map is grey / no tiles | The map tiles come from OpenStreetMap over the internet. Check your connection; the list still works. |

## Repository layout
| Folder | Contents |
|---|---|
| [`backend/`](backend/) | Python · Django REST API · PostgreSQL + PostGIS |
| [`frontend/`](frontend/) | TypeScript · React · Vite · Tailwind CSS · Leaflet |
| [`docs/`](docs/) | Architecture, database, API contracts, threat model, roadmap and **one guide per feature** |

## Start reading here
1. [docs/decisions.md](docs/decisions.md) — choices that need approval
2. [docs/architecture.md](docs/architecture.md)
3. [docs/features/](docs/features/) — one plain-English guide per feature
4. [docs/api-contracts.md](docs/api-contracts.md) · [docs/database.md](docs/database.md) · [docs/threat-model.md](docs/threat-model.md) · [docs/roadmap.md](docs/roadmap.md)

AI agents: read [AGENTS.md](AGENTS.md) first.

## Licence
MIT — see [LICENSE](LICENSE).
