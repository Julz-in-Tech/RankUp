# RankUp — Backend

Python 3.12 · Django 5.2 LTS · Django REST Framework · GeoDjango · PostgreSQL 16 + PostGIS · Redis

Everything server-side lives in this folder: API endpoints, database models, migrations, business rules, permissions and backend tests.
**How to run it:** see [Running the project](../README.md#running-the-project) in the main README.

## What exists so far
| Path | What it is |
|---|---|
| `config/settings/base.py` | Shared settings. Safe defaults: Argon2 only, deny-by-default API, JSON only, 64 KB body limit, 5 s query timeout, log redaction |
| `config/settings/dev.py` / `test.py` / `prod.py` | Per-environment overrides. `prod.py` requires every secret from the environment and enables HTTPS-only cookies and HSTS. |
| `config/env.py` | Helpers to read environment variables |
| `apps/core/models.py` | `UUIDModel`, `TimeStampedModel`, `SoftDeleteModel`, `DataSource` |
| `apps/core/verification.py` | `VerificationStatus`, `VerifiedContent` (the verification block every transport record inherits), `is_stale()` |
| `apps/core/serializers.py` | `StrictInputSerializer` (rejects unknown fields → stops mass assignment), `VerificationSerializer` |
| `apps/core/exceptions.py` | Turns every error into RFC 9457 problem+json; never leaks stack traces |
| `apps/core/pagination.py` | `?page=&page_size=` with a server cap of 50 |
| `apps/core/logging.py` | Removes query strings (and therefore coordinates) from logs |
| `apps/core/management/commands/assert_no_dev_fixtures.py` | Production container refuses to start if test data exists |
| `apps/core/views.py` | `GET /api/v1/health` + JSON 404/500 handlers |
| `apps/accounts/models.py` | Custom `User` (email login, role, case-insensitive unique email). Login endpoints come in step 3. |
| `gunicorn.conf.py` | Production server; access log has no query strings and no IPs |
| `Dockerfile` | `dev` and `prod` targets, non-root user, hash-checked installs |

## Layout (target)
```
backend/
├── config/           settings/{base,dev,test,prod}.py, urls.py, wsgi.py
├── apps/
│   ├── core/         ✅ verification block, data sources, errors, pagination, logging
│   ├── accounts/     🟡 user model done; auth endpoints next
│   ├── geo/          ✅ areas + autocomplete (aliases, typo-tolerant)
│   ├── places/       ✅ categories, places, PostGIS nearby + text search, load_dev_fixtures, import_places
│   ├── taxi_routes/  hand_signals/
│   ├── pickup_notices/  safety/  reports/  audit/
├── fixtures/dev/     labelled TEST DATA only
├── requirements/     *.in (what we want) → *.txt (exact locked versions + hashes)
└── openapi.yaml      generated API contract (frontend types are built from this)
```
Each app uses the same files: `models.py`, `serializers.py`, `selectors.py` (reads), `services.py` (writes + rules + audit), `views.py`, `permissions.py`, `urls.py`, `tests/`.

## Debugging tips
- **Is the bug in the backend?** Call the endpoint directly (browser, Swagger at `/api/docs/`, or `curl`). If the JSON is right, the bug is in the frontend.
- **See the SQL a query makes:** `docker compose exec backend python manage.py shell`, then `print(MyModel.objects.filter(...).query)`.
- **Stop at a line:** add `breakpoint()` and run that test with `docker compose run --rm backend pytest path/to/test.py -s`.
- **Tests use their own database** (`test_rankup`), created and destroyed automatically, so your dev data is never touched.
