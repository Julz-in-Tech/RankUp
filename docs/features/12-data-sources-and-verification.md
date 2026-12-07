# 12 — Data Sources and Verification

## What it does
This is the trust system behind every piece of transport information. It answers, for anything on screen: **Where did this come from? Has someone checked it? When?**

## Verification statuses
| Status | Passenger sees | Typical source |
|---|---|---|
| `official` | Official information | Authority or operator publication (for example Gautrain) |
| `verified` | Verified by RankUp | Moderator checked it (field survey, phone call, multiple sources) |
| `source_imported` | Public map data – not yet verified | OpenStreetMap import |
| `community_reported` | Reported by the community – not confirmed | Accepted user report |
| `unverified` | Not yet verified | Draft |
| `outdated` | Information needs review | Was verified, now needs re-checking |

Plus the computed `is_stale` flag (last verified > 180 days ago) and the separate `is_dev_fixture` flag.

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/core/verification.py` (`VerificationStatus`, `VerifiedContent` abstract model, `is_stale`), `backend/apps/core/serializers.py` (`VerificationSerializer`), `backend/apps/core/models.py` (DataSource), `backend/apps/core/management/commands/assert_no_dev_fixtures.py` (**the production container runs this first and refuses to start if fixtures exist**) ✅ built |
| Backend | `backend/fixtures/dev/` (fake data), `backend/apps/places/management/commands/import_osm.py` |
| Frontend | `frontend/src/components/ui/VerificationBadge.tsx`, `SourceInfo.tsx`, `TestDataBadge.tsx` |

## Development fixtures
- Located only in `backend/fixtures/dev/`, loaded by `manage.py load_dev_fixtures` (works in dev only).
- Every fixture row has `is_dev_fixture = true` and a `data_sources` row of kind `dev_fixture`.
- Fixture names include "(TEST DATA)". Fixture coordinates may sit on real streets so the map looks realistic, but **routes, signal meanings and notices in fixtures use obviously fake destinations** ("Test Destination A").
- The frontend shows a yellow **TEST DATA** badge on any fixture record.

## Real data sources to investigate
| Source | What | Licence notes |
|---|---|---|
| OpenStreetMap (Overpass / Geofabrik extract) | Bus stops and stations, rail and Gautrain stations, some taxi ranks | ODbL: attribution required; share-alike applies to derived databases |
| Gautrain public information | Stations, Gautrain bus routes | Check terms; record the URL as the source |
| Rea Vaya / Metrobus / PUTCO / Tshwane bus info | Bus stations and routes | Check each operator's terms |
| Municipal / provincial transport data (City of Johannesburg, Gauteng Dept. of Roads and Transport) | Rank lists, integrated transport plans | Often PDFs; enter manually with the source |
| Academic and NGO research on minibus taxi networks (for example the WhereIsMyTransport open data, if still available) | Routes, ranks | Check licence before use |
| Field surveys (you / volunteers) | Hand signals, rank details, routes | Record date, surveyor and method |

**Mapping services do not provide minibus-taxi routes or hand-signal meanings.** These must come from local, sourced research.

## Rules
- Every content row has a `source_id`. Published signal guides additionally need `last_verified_at` (database constraint).
- Only admins can set `official`.
- Changing a record's content resets it to `unverified` unless the editor re-verifies it in the same action.

## Tests
Fixture loader refuses to run in production; production startup check fails with fixtures present; badge text for each status; `is_stale` computation; editing resets the status.

## Importing real places
`python manage.py import_places` loads `backend/apps/places/data/johannesburg_places.json` (added 2026-11-02):
- **41 places from OpenStreetMap** (ODbL, "© OpenStreetMap contributors"), status `source_imported`: Noord Taxi Rank, Bree Street Taxi Rank, Wanderers Taxi Rank, Alexandra Taxi Rank, Johannesburg Park Station, Rosebank Gautrain Station and the 35 Rea Vaya stations mapped on OSM. Rea Vaya stations mapped twice (one per direction) were merged.
- **5 placeholders** (no location, status `unverified`): Honeydew, Cosmo City, Enkomeni and MTN taxi ranks, and the Wanderers Bus Terminal. They are not on OSM, and coordinates are never guessed. *MTN Taxi Rank:* OSM tags Noord Taxi Rank with `alt_name` "MTN Noord Taxi Rank", but the owner confirmed on 2026-11-29 that MTN is a different rank, so it is kept separate and Noord has no MTN aliases. Add the real location once someone has checked it on the ground.
- **Every Gauteng taxi rank on OpenStreetMap** (added 2026-12-07, owner's request): an Overpass query for `amenity=taxi` (and taxi-named bus stations) inside the Gauteng boundary (`ISO3166-2=ZA-GP`) returned 120 objects. Added: 95 taxi ranks, 6 Pretoria CBD pickup points as `taxi_stop` (their OSM names say where the taxis go, e.g. "Taxi to Hatfield", "Marabastad to Midrand"), and "Sandton (Stella Str) Taxi Cabs" as `metered_taxi`. Unnamed ranks are named after their street from Nominatim reverse geocoding ("Taxi rank, Union Street"); an unnamed one within 150 m of another rank is treated as part of it (8 skipped). Left out: the A Re Yeng platform called Bosman, the second outline of Oakwood Taxi Rank, and Metro Mall, which is the same place as Bree Street Taxi Rank and is now its alias. OSM is not a complete list: Gauteng has many more ranks than are mapped.
- **Routes from the national taxi association register (added 2026-12-07, owner's request):** the National Land Transport Information System (NLTIS, National Department of Transport) publishes each registered taxi association's routes (report OLAS OR03/5: origin rank, destination, street by street). We read the reports of the Gauteng associations (route codes starting `GP`, registration numbers starting `RASGPA`, status registered) and kept each route's origin rank and destination. Destinations are shown as the register names them, without register words like "Temporary Allocated". Only the registered direction is included. The source is kind `official`, but routes are `unverified` ("Not yet verified"): a registered route is not proof that taxis run it today. The importer refuses a data file that tries to import routes as `official` (admins only).
- **Ranks named in that register:** a route's origin rank that RankUp already has (matched by hand, e.g. Baragwanath Main Taxi Rank = Bara Taxi Rank, Johannesburg Metro Mall Taxi Rank = Bree Street) uses that place. Every other origin rank is added as an unmapped rank (`nltis:rank:*`, no location, `unverified`), findable by name, like the placeholders below. The register gives no coordinates, and none are guessed. Temporary allocated ranks are named "… (temporary)". Spellings of one rank are merged, with the other spellings kept as aliases.
- **Not included:** Putco. OSM only has Putco *depots* (where buses are parked), not passenger terminals. Bus depots are left out for the same reason.

The file is a hand-checked snapshot, so imports are repeatable and don't depend on the Overpass API being up. Running the command again updates places by `external_ref`, but **never touches a place that staff have reviewed (its status changed) or deleted**.

## Status
🟡 Verification block, sources, test-data loader and production guard done. Johannesburg place import done (`import_places`), and every Gauteng taxi rank on OSM added (2026-12-07). Routes and unmapped ranks from the NLTIS taxi association register added (2026-12-07); they need checking at the rank and locations for the unmapped ones.
