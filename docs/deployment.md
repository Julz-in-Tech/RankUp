# Deployment: Render (API) + Vercel (website)

Decision D16, updated 2026-11-03: the API, database and Redis run on **Render**; the website runs on **Vercel**.

```
Browser ──► Vercel (rankup….vercel.app)
             ├─ /            the React app (static files)
             └─ /api/*  ──►  Render: rankup-api ──► rankup-db (PostgreSQL + PostGIS)
                                                └─► rankup-redis (rate-limit counters)
```

The browser only ever talks to the Vercel address. Vercel forwards `/api` to Render, just like Vite does in development, so cookies stay first-party and no CORS setup is needed.

| File | What it sets up |
|---|---|
| [`render.yaml`](../render.yaml) | Render Blueprint: API (Docker, `backend/Dockerfile` prod stage), PostGIS database, Redis. On every start: migrations → `import_places` → test-data guard → gunicorn. |
| [`frontend/vercel.json`](../frontend/vercel.json) | Build settings, the `/api` forwarding to Render, page fallback for the app's routes, and security headers. |

## First deployment (about 20 minutes, mostly waiting)

**0. Pick the branch.** Render and Vercel deploy from GitHub. Merge the `project-scaffold` pull request into `main` first (or choose `project-scaffold` as the branch in steps 1 and 3).

**1. Render: API, database and Redis**
1. Sign in at <https://dashboard.render.com> with GitHub.
2. **New → Blueprint** → choose the `RankUp` repository → Render reads `render.yaml`.
3. It asks for two values:
   - `DJANGO_ALLOWED_HOSTS`: `rankup-api.onrender.com`
   - `DJANGO_CSRF_TRUSTED_ORIGINS`: your Vercel address from step 3, for example `https://rankup.vercel.app`. If you don't know it yet, enter `https://rankup.vercel.app` and correct it later under *rankup-api → Environment*.
4. **Apply.** The first build takes about 10 minutes (it installs GDAL for maps).
5. Check: open `https://rankup-api.onrender.com/api/v1/health`. You should see `{"status":"ok"}`.

> If Render gives the service a different address (for example `rankup-api-x1y2.onrender.com`), use that address in `DJANGO_ALLOWED_HOSTS` **and** in the `/api` line of `frontend/vercel.json`.

**2. Check the data loaded:** `https://rankup-api.onrender.com/api/v1/places/search?q=Bree` should list Bree Street Taxi Rank.

**3. Vercel: the website**
1. Sign in at <https://vercel.com> with GitHub.
2. **Add New → Project** → import `RankUp`.
3. Set **Root Directory** to `frontend`. Leave everything else as Vercel detects it (Vite).
4. **Deploy.** Then open the address Vercel gives you.
5. If that address isn't the one you entered in step 1.3, update `DJANGO_CSRF_TRUSTED_ORIGINS` on Render.

After this, every push to the deploy branch redeploys both automatically.

## Keeping the API on the site's own address
- The frontend calls **`/api/v1` only** (`frontend/src/api/client.ts`), never `https://….onrender.com`. The site's Content Security Policy (`connect-src 'self'` in `vercel.json`) blocks any other address, and the session cookie must stay first-party. A hard-coded Render address (commit `716a718`) once broke every request in production; `frontend/src/api/apiOrigin.test.ts` now fails if one comes back.
- **`DJANGO_CSRF_TRUSTED_ORIGINS` on Render must be the exact Vercel address** (for example `https://rankup.vercel.app`, no trailing slash). Through the forwarding, Django sees Render's hostname as the host but the browser's `Origin` is the Vercel address. If the two don't match, every signed-in change (profile, reports, saved places) is refused with 403. Tested in `backend/apps/accounts/tests/test_proxied_auth.py`.
- Never "fix" a blocked request by loosening the CSP (`connect-src *`) or by enabling CORS: route it through `/api` instead.

## Free plan limits
- The Render free API **sleeps after about 15 minutes without visits**. The next visit wakes it, which takes up to a minute.
- Render's free database is **temporary** (Render deletes free databases after a fixed period; check their current terms). Upgrade it before real users depend on it. Places can be reloaded with `import_places`, but accounts and reports could not.
- Upgrading to paid instances also allows a separate pre-deploy step for migrations.

## Before a real public launch
- **Map tiles (D5):** the app still uses the public OpenStreetMap tile servers, which allow only light use. Switch to a tile provider (for example MapTiler or Stadia) and add its address to `img-src` in `vercel.json`. Satellite/Hybrid (Esri) and Terrain (OpenTopoMap) are free for light use too (features/15).
- **Address lookups:** set `GEOCODER_URL` to a self-hosted Nominatim or a commercial geocoder; the public Nominatim allows only 1 request per second for the whole app.
- **Assistant (D20):** "Ask RankUp" works without any key (no-AI mode). To switch on AI answers, add `ANTHROPIC_API_KEY` on Render (rankup-api → Environment).
- **Walking directions (D19):** set `DIRECTIONS_OSRM_URL` on Render to a self-hosted OSRM or a commercial routing API before real traffic; the default public server is for development only.
- **Security headers:** `style-src` allows `'unsafe-inline'` because the map library positions and colours markers with inline styles. Scripts stay `'self'` only, which is the part that blocks XSS.
- **Rate limits:** `DJANGO_NUM_PROXIES=2` assumes every request comes through Vercel. Requests sent straight to the `onrender.com` address can fake their IP and dodge rate limits. Restricting direct access is a launch task (Phase 6).
- Production refuses to start if any test data is in the database (`assert_no_dev_fixtures`). Never run `load_dev_fixtures` there.
