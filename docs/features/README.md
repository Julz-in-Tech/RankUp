# Feature Guides

There is one file per feature. Every file uses the same sections:

1. **What it does** — in plain English
2. **User journey** — step by step, from the passenger's point of view
3. **Where the code lives** — exact folders in `backend/` and `frontend/`
4. **Data** — database tables used
5. **API** — endpoints (the full contract is in [../api-contracts.md](../api-contracts.md))
6. **Rules and safeguards** — what must never happen
7. **Security and privacy**
8. **Tests**
9. **Status** — honest progress tracking

| # | Feature | Status |
|---|---|---|
| 01 | [Home page](01-home.md) | ✅ Done |
| 02 | [Nearby transport and map](02-nearby-transport-map.md) | ✅ Done |
| 03 | [Taxi rank finder](03-taxi-rank-finder.md) | ✅ Done |
| 04 | [Taxi route finder](04-taxi-routes.md) | ✅ Route finder done · Tested (variations, stops, operators planned) |
| 05 | [How to stop a taxi (hand signals)](05-hand-signal-guide.md) | 🟡 Four sourced signs shown (reported, not checked); verified guides planned |
| 06 | [E-hailing pickup information](06-ehailing-pickup-info.md) | ✅ Backend done · Frontend done · Tested |
| 07 | [Passenger safety centre](07-safety-centre.md) | ✅ Notices, emergency numbers, reporting done · Tested (trip sharing later) |
| 08 | [Reports and moderation](08-reports-moderation.md) | 🟡 Submission + moderation state machine done · Tested (staff API and "My reports" wait for accounts) |
| 09 | [Accounts and login](09-accounts.md) | ✅ Backend done · Frontend done · Tested (incl. staff MFA, D24) |
| 10 | [Admin dashboard](10-admin-dashboard.md) | 🟡 First version (reports, alerts, safety notices, users, audit log) |
| 11 | [Search and geocoding](11-search-and-geocoding.md) | 🟡 Partly done |
| 12 | [Data sources and verification](12-data-sources-and-verification.md) | 🟡 Partly done |
| 13 | [Help & FAQ](13-help-faq.md) | Frontend done · Tested |
| 14 | [Installable app (PWA) and offline](14-installable-app.md) | Frontend done · Tested |
| 15 | [Map views and walking directions](15-maps-and-walking-directions.md) | Backend done · Frontend done · Tested |
| 16 | [Assistant ("Ask RankUp")](16-ai-assistant.md) | No-AI mode live · AI mode ready (needs API key) · Tested |
| 17 | [Live alerts ("like Waze")](17-live-alerts.md) | ✅ Backend done · Frontend done · Tested (on the home map too) |
| 18 | [Walk trail](18-walk-trail.md) | ✅ Frontend done · Tested (on-device only) |
| 19 | [Fares](19-fares.md) | ✅ Gautrain (official, Sept 2026) · Tested |

**Status values:** Planned → In progress → Backend done → Frontend done → Tested → Released.
Update the status here **and** in the feature file whenever it changes.
