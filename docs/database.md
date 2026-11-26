# Database Design

> Status: **PROPOSED — awaiting approval.**
> PostgreSQL 16 + PostGIS 3. Tables are created by Django migrations in `backend/apps/*/migrations/`.

## 1. Conventions

- Primary keys: `UUID` (random). They cannot be guessed, which gives an extra layer against IDOR. Permission checks are still always done.
- All tables have `created_at` and `updated_at` (UTC, `timestamptz`).
- Content tables use **soft delete** (`deleted_at`) so moderation and audit history survive.
- Locations use `geography(Point, 4326)` (normal GPS latitude and longitude) with a **GiST spatial index**. Distances come back in metres.
- Text search uses the `pg_trgm` extension, so "Bara", "Baragwanath" and small typos still match.

## 2. The verification block (shared by all transport content)

These columns appear on **places, routes, route variations, signal guides, pickup notices and safety notices**. They live in one shared abstract model in `apps/core`, so they are defined once:

| Column | Type | Meaning |
|---|---|---|
| `verification_status` | enum (below) | How much we trust this record |
| `source_id` | FK → `data_sources` | Where the information came from |
| `last_verified_at` | timestamptz, nullable | When someone last confirmed it |
| `verified_by_id` | FK → `users`, nullable | Which moderator or admin confirmed it |
| `is_published` | bool | Whether the public can see it |
| `is_dev_fixture` | bool | Fake development data. **Production refuses to start if any exist.** |

**`verification_status` values**, with the wording passengers will see:

| Value | Shown to passengers as |
|---|---|
| `official` | "Official information" (from an authority or operator) |
| `verified` | "Verified by RankUp" |
| `source_imported` | "Public map data – not yet verified" (for example OpenStreetMap) |
| `community_reported` | "Reported by the community – not confirmed" |
| `unverified` | "Not yet verified" (usually not published) |
| `outdated` | "Information needs review" |

The API also returns a computed `is_stale` flag when `last_verified_at` is older than a configurable age (proposed: 180 days).

## 3. Tables by module

### accounts
| Table | Key columns |
|---|---|
| `users` | id, email (unique, case-insensitive), password_hash (Argon2id), display_name (optional), role (`user`/`moderator`/`admin`), is_active, email_verified_at, mfa_enabled, mfa_secret_encrypted (Fernet, D24), last_login_at, deleted_at |
| `user_sessions` | id, user_id, session_key_hash (SHA-256), created_at, last_seen_at, revoked_at, user_agent_summary ("Chrome on Android"), ip_prefix (e.g. `196.21.x.x`, not the full address). Built 2026-11-26; staff idle/absolute limits are enforced by middleware |
| ~~`password_reset_tokens`~~ | *Not built (D24):* Django's reset tokens are stateless, single-use (tied to the password hash) and expire after 30 min |
| `mfa_recovery_codes` | id, user_id, code_hash, used_at |
| `saved_places` | id, user_id, label, place_id (nullable), area_id (nullable), location (nullable) — one of the three is required |

### core
| Table | Key columns |
|---|---|
| `data_sources` | id, name, kind (`official`, `operator`, `openstreetmap`, `field_survey`, `community`, `research`, `news` *(added 2026-11-12: journalism, never enough for "official")*, `dev_fixture`), url, licence, attribution_text, notes |

### geo
| Table | Key columns |
|---|---|
| `areas` | id, name, kind (`suburb`, `township`, `cbd`, `landmark`, `shopping_centre`, `municipality`), municipality, province, centroid (Point), boundary (MultiPolygon, nullable), source_id |
| `area_aliases` | id, area_id, alias (for example "Joburg CBD" and "Town" → Johannesburg CBD) |

### places
| Table | Key columns |
|---|---|
| `transport_categories` | id, code (`taxi_rank`, `taxi_stop`, `metered_taxi`, `ehailing_pickup_point`, `bus_station`, `bus_stop`, `gautrain_station`, `gautrain_bus_stop`, `rail_station`, `long_distance_bus_terminal`), name, icon_key, sort_order |
| `transport_places` | id, category_id, name, description, address_text, area_id, location (Point, **GiST index**; **nullable** — empty only for a placeholder: a real place whose position hasn't been mapped yet), operating_hours (jsonb, only if verified), contact_phone, website, status (`active`, `temporarily_closed`, `closed`), external_ref (for example an OSM id) **+ verification block** |
| `place_aliases` | id, place_id, alias (for example "Bree", "Noord") |

### taxi_routes
| Table | Key columns |
|---|---|
| `operators` | id, name, kind (`taxi_association`, `bus_operator`, `rail_operator`, `metered_taxi_company`), contact, **verification block** |
| `taxi_routes` | id, origin_place_id (the rank), destination_area_id, destination_label (the wording on the taxi or that the driver uses), direction_notes, operator_id (nullable), passenger_instructions, external_ref (repeatable imports), **verification block**. *Built 2026-11-03 without `operator_id` (operators table not built yet).* |
| `taxi_fares` *(added 2026-11-26, D25)* | id, origin_place_id, destination_label, route_id (nullable, linked when a matching route exists), amount (rand), reported_on, source_id, reporter_id (nullable, set to null on account deletion), review_status (`pending`, `approved`, `rejected`), reviewed_by_id, reviewed_at, review_note, external_ref. Only `approved` fares are public |
| `route_variations` | id, route_id, name, notes, path (LineString, nullable), **verification block** |
| `route_stops` | id, variation_id, sequence, label, place_id (nullable), location (nullable) |

### hand_signals
| Table | Key columns |
|---|---|
| `hand_gestures` | id, code, name, hand_shape_description, illustration_key (points to an **original SVG** in the frontend). This describes only the *shape* of the hand, not its meaning. |
| `signal_guides` | id, gesture_id, used_in_area_id (where the convention applies), route_id (nullable), destination_area_id, destination_label, meaning (what the signal communicates), steps (text[]), local_variations, confirm_reminder, **verification block** |

**Database rule (CHECK constraint):** a signal guide can only have `is_published = true` if `source_id` and `last_verified_at` are set and the status is `verified` or `official` *(see decision D7)*.

### pickup_notices
| Table | Key columns |
|---|---|
| `ehailing_services` | id, code (`uber`, `bolt`, `indrive`, `other`), name |
| `pickup_notices` | id, place_id (nullable), area_id (nullable), location (nullable), notice_type (`official_restriction`, `verified_access_rule`, `reported_dispute`, `temporary_disruption`, `unverified_report`), title, description, alternative_pickup *(added 2026-11-12)*, reported_at, expires_at (nullable), external_ref *(repeatable imports)*, deleted_at, **verification block**. location is copied from the place when empty |
| `pickup_notice_services` | notice_id, service_id (many-to-many) |

Rule: `official_restriction` is only allowed when the source kind is `official` or `operator`. This is enforced in `services.py` and tested.

### safety
| Table | Key columns |
|---|---|
| `safety_notices` | id, notice_type (`safety_notice`, `unsafe_pickup`, `disruption`, `guidance`), severity (`info`, `caution`, `warning`), title, body, area_id, display_location (**coarsened** Point), valid_from, valid_until, **verification block** |
| `emergency_contacts` | id, name, phone, description, region, sort_order, source_id, last_verified_at |
| `trip_shares` *(later phase)* | id, user_id, token_hash, summary (jsonb), snapshot_location (nullable, only if the user chose to include it), expires_at (max 12 h), revoked_at |
| `trusted_contacts` *(later phase)* | id, user_id, name, contact_hint (no phone or email needed if sharing is done through the user's own apps) |

### reports
| Table | Key columns |
|---|---|
| `reports` | id, reporter_id (nullable, set to null when an account is deleted), report_type (`wrong_rank_info`, `wrong_route_info`, `wrong_signal_info`, `pickup_dispute`, `unsafe_location`, `suspicious_activity`, `harassment`, `other`), target_type (`place`, `route`, `pickup_notice`, `safety_notice`, `alert`) + target_id (nullable), description, location (exact, **moderators only**), status (`submitted`, `in_review`, `accepted`, `rejected`, `duplicate`), assigned_to_id, duplicate_of_id *(added 2026-11-12)*, resolution_note, resolved_at |
| `report_events` | id, report_id, actor_id, from_status, to_status, note, created_at (moderation history) |

A report is **never** shown publicly. Accepting a report may lead a moderator to create or edit a notice, which is a separate, audited action.

### alerts *(added 2026-11-12, decision D21, features/17)*
| Table | Key columns |
|---|---|
| `community_alerts` | id, alert_type (`taxi_strike`, `protest`, `road_closed`, `rank_closed`, `no_taxis`, `crash`, `flooding`, `police`, `unsafe`, `heavy_traffic` *(last three added 2026-11-26)*), location (**rounded to ~200 m before saving**), expires_at (indexed), last_confirmed_at, still_there_count, gone_count, reporter_key (daily-rotating HMAC, **not an IP**), hidden_at, hidden_reason |
| `community_alert_votes` | id, alert_id, voter_key (daily-rotating HMAC), vote (`still_there`, `gone`), created_at; unique (alert_id, voter_key) |

No free text is stored. Expired alerts can be deleted after 30 days (retention job not built yet).

### fares *(added 2026-11-26, features/19)*
| Table | Key columns |
|---|---|
| `fare_tables` | id, operator, product, effective_from, source_id (must be `official` or `operator`), rules (jsonb list of plain-language rules), stations (jsonb, operator's order), is_published |
| `fares` | id, table_id, from_label, to_label, peak, off_peak (rand, decimal). One row per pair; the same in both directions |

### audit
| Table | Key columns |
|---|---|
| `audit_log` | id, actor_id, actor_role, action (`place.update`, `report.accept`, `user.role_change`…), entity_type, entity_id, changes (jsonb diff, secrets removed), ip_prefix, created_at |
| `usage_daily` | date, metric (`nearby_search`, `route_search`, …), count. **Totals only, no per-user tracking.** |

The application's database user gets **INSERT and SELECT only** on `audit_log` (no UPDATE or DELETE), so the log cannot be rewritten through the app.

## 4. Relationship overview

```
data_sources ─┬─< transport_places >── transport_categories
              │        │ ▲
              │        │ └── place_aliases
              │        ▼
              ├─< taxi_routes ──< route_variations ──< route_stops
              │        │                 operators >──┘ (route.operator_id)
              │        ▼
              ├─< signal_guides >── hand_gestures
              ├─< pickup_notices >──< ehailing_services
              └─< safety_notices
areas ──< (places, routes.destination, signal_guides, notices, saved_places)
users ──< user_sessions, saved_places, reports, audit_log, trip_shares
reports ──< report_events
```

## 5. Data retention (POPIA-aware, proposed)

| Data | Kept for |
|---|---|
| Nearby-search coordinates | **Not stored** |
| Session records | 30 days after expiry |
| Password reset tokens | Deleted after use, or 24 h after expiry |
| Reports | 2 years, then the description is anonymised and the exact location is deleted |
| Audit log | 2 years |
| Deleted account | Personal data removed immediately. Reports are kept but unlinked from the user. |
| Trip shares | Deleted 24 h after expiry |
| Backups | Encrypted, 30-day rotation |

A scheduled management command (`manage.py purge_expired`) enforces these periods.
