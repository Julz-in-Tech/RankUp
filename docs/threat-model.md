# Security Threat Model

> Status: **PROPOSED — first version.** This file will be revisited after every phase.
> References: OWASP ASVS 4.0 (target Level 2), OWASP API Security Top 10 (2023), STRIDE.
> **This application is not, and will never be claimed to be, "unhackable".** This document lists known risks, how we reduce them, and what is left over.

## 1. What we are protecting (assets)

| Asset | Why it matters |
|---|---|
| Staff accounts (admin and moderator) | Whoever controls them controls what every passenger sees |
| Transport information integrity | Wrong rank, route or signal information can send people to the wrong place or into danger |
| Reporter identity and report locations | Reporting harassment or crime can put the reporter at risk |
| User location | Coordinates show where a person is right now |
| User accounts and passwords | Normal account security |
| E-hailing and safety notices | False notices could escalate taxi / e-hailing conflict |
| Audit log | It is our evidence of who changed what |

## 2. Who might attack (actors)

- **Anonymous internet user**: scrapers, bots, credential stuffers.
- **Registered user acting maliciously**: false reports, trying to read others' data, trying to become admin.
- **Organised interest group**: mass false reports to discredit a rank or an e-hailing service.
- **Compromised or malicious moderator**: publishing false notices, leaking reporter data.
- **Supply chain**: a malicious npm or PyPI package.

## 3. Trust boundaries

```
[Browser] ──(1)── [nginx] ──(2)── [Django API] ──(3)── [PostgreSQL / Redis]
                                     └──(4)── [External geocoder / email]
```
1. Internet → our edge. Nothing from the browser is trusted.
2. Proxy → app. Only nginx can reach the app.
3. App → data. The database is on a private Docker network only, and the app uses a least-privilege DB user.
4. App → third parties. Only fixed URLs from config; user input is never used as a URL.

## 4. STRIDE analysis

| # | Threat | Example | Mitigations | Leftover risk |
|---|---|---|---|---|
| S1 | **Spoofing**: credential stuffing | Bot tries leaked passwords | Argon2id hashing, login rate limits, generic "invalid email or password" message, common-password check, MFA for staff | Users who reuse passwords and have no MFA |
| S2 | Spoofing: session theft | XSS steals a token | Session in an **HttpOnly, Secure, SameSite=Lax** cookie (JavaScript cannot read it); session ID rotated at login; strict CSP | Malware on the user's device |
| S3 | Spoofing: password reset abuse | Guessing or reusing a reset token | 256-bit random token, only its hash stored, 30-minute expiry, single use, same response whether or not the email exists, all sessions revoked after reset | Compromised email inbox |
| T1 | **Tampering**: SQL injection | `q=' OR 1=1--` | Django ORM (parameterised); raw SQL banned except reviewed PostGIS helpers that still use parameters; tests with injection payloads | — |
| T2 | Tampering: mass assignment | `PATCH /me {"role":"admin"}` | Separate input serializers with an explicit field list; unknown fields → 400; test included | — |
| T3b | Tampering: false live alerts (D21) | Someone posts a fake "taxi strike" to empty a rank | Labelled "not confirmed"; fixed types, no free text; 5/hour per IP; expiry ≤ 24 h; "it's over" votes remove it; moderators hide (audited) | A group with many IPs can keep a false alert up for a few hours → watch the hide log; add accounts or reputation later |
| T3 | Tampering: false information | Fake signal guide or fake "no pickup" notice | Nothing published without moderation; `official` needs an admin and an official source; DB constraint on signal guides; full audit log | A careful insider (see E2) |
| T4 | Tampering: CSRF | Another site submits a form as the user | SameSite cookie + Django CSRF token header on every write; exact CORS allowlist | — |
| R1 | **Repudiation**: "I didn't approve that" | A moderator denies an action | Append-only `audit_log` (DB user cannot UPDATE or DELETE it), includes actor, role, before and after | DB superuser could still change it → off-site log backup |
| I1 | **Information disclosure**: IDOR / BOLA | `GET /me/saved-places/{someone-else's id}` | Every query is scoped to the owner in the selector; returns 404; UUIDs; automated IDOR tests for every owned resource | — |
| I2 | Disclosure: reporter exposure | Public sees who reported harassment | Reports are never public; reporter identity visible to staff only; exact location for staff only, public notices use coarsened locations | Insider leak |
| I3 | Disclosure: user location | Coordinates in logs or analytics | Nearby coordinates are not stored or logged; request logging strips `lat`/`lng`; IPs truncated; no third-party analytics *(D11)* | The browser's own geolocation provider |
| I5 | Disclosure: chat text to the AI provider; prompt injection | Users type personal details; someone tries to make the assistant say false transport info or ignore its rules | The chat warns that messages go to Anthropic and asks for no personal details; RankUp stores and logs nothing; coordinates never sent to the model (tools return distances). The model can only read data through read-only tools over published records; it has no write access. Replies render as plain text (no HTML). `system` role and unknown fields rejected; size and rate limits | Anthropic's own data handling (API terms); the model can still word an answer badly, hence the on-screen "AI answers can be wrong, confirm with the driver" |
| I4 | Disclosure: location to map/routing services | Third parties learn where a user is or is going | Walking routes go through our backend (D19): the routing service sees start/end points but not the user's IP; nothing stored or logged. Address lookups ("You're near …") go the same way to Nominatim and are not cached server-side. Tile servers (OSM, Esri, OpenTopoMap) see which map area is viewed, as with any web map. Live position is used only while turn-by-turn guidance is on | Routing and tile providers' own logging (choose production providers with suitable terms) |
| I4 | Disclosure: error details | Stack trace shows paths or SQL | `DEBUG=False` in production; problem+json errors only; errors logged on the server | — |
| I5 | Disclosure: secrets | API key committed to git | `.env` git-ignored, gitleaks in CI and pre-commit, no secret keys in frontend bundles | — |
| I6 | Disclosure: account enumeration | Register or reset shows "email exists" | Identical responses and similar timing | Timing side channels (partly reduced) |
| D1 | **Denial of service**: expensive queries | `radius_m=99999999`, huge page sizes | Server-side caps (radius ≤ 50 km, page_size ≤ 50), spatial indexes, query timeouts | Distributed attacks need an upstream WAF/CDN |
| D2 | DoS: report flooding | Bots submit thousands of reports | Rate limits, account requirement for allegations *(D8)*, moderator queue tools | — |
| D3 | DoS: provider exhaustion | Abuse of our geocoder proxy | `/geocode` rate limit + response caching | — |
| E1 | **Elevation of privilege**: user → admin | Role change via the API | Only admins can change roles, never their own; permission tests per endpoint; MFA required for every staff action | — |
| E2 | Elevation: malicious moderator | Publishes a false "official" restriction | Moderators cannot set `official`; admin review of moderator actions in the audit log; 2-person rule for `official_restriction` *(optional, D6)* | Collusion |
| X1 | **XSS** | Script inside a report description | React escapes output by default; `dangerouslySetInnerHTML` is banned (ESLint rule); plain text only (no HTML/Markdown) in user content; CSP `script-src 'self'` | — |
| X2 | **SSRF** | User makes the server fetch an internal URL | No endpoint accepts a URL; geocoder base URL fixed in config; outbound calls have timeouts | — |
| X3 | **Supply chain** | Malicious package | Locked dependencies with hashes, pip-audit + npm audit in CI, Dependabot, minimal dependency list | Zero-day packages |
| P1 | **Physical-world harm** | A notice inflames taxi / e-hailing conflict or points to a person | Neutral wording guidelines; no naming of individuals; moderators trained to reject inflammatory content; `expires_at` on temporary notices | Content judgement is human |

## 5. Security headers (nginx, production)

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self';
  img-src 'self' data: https://<tile-provider>; connect-src 'self';
  frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(self), camera=(), microphone=()
```

**Service worker (PWA, features/14):** caches only RankUp's own app files. It never caches `/api/*` responses or map tiles, so no transport data or location-related answers are stored on the device by RankUp. `sw.js` is served with `Cache-Control: no-cache`.

## 6. Infrastructure controls

- Containers run as a **non-root** user, with read-only root filesystems where possible and slim base images.
- PostgreSQL is not exposed on a public port. The app uses its own DB role (no superuser; INSERT and SELECT only on the audit log).
- Secrets come from environment variables. `.env.example` contains placeholders only.
- Backups: nightly `pg_dump`, encrypted, with a **tested** restore procedure (Phase 6).
- CI security jobs: Bandit, Semgrep, pip-audit, npm audit, gitleaks, OWASP ZAP baseline against a staging build.

## 7. Security tests (to be written alongside each feature)

IDOR on every owned resource · role escalation · mass assignment · SQL injection payloads on search parameters · XSS payloads rendered as text · CSRF rejected without a token · rate limits return 429 · radius and page caps · unpublished and fixture data hidden in production mode · audit entries created for staff actions.

## 8. Accepted risks (reviewed 2026-11-02)

| Risk | Why accepted | Revisit |
|---|---|---|
| `minimatch` < 11 ReDoS (GHSA-g3hv-75wg-m249, moderate) in ESLint, typescript-eslint and openapi-typescript | Dev-only tools that read our own source files, not user input; not in the production bundle. The fix exists only in minimatch 11, and forcing it across 3 majors could break the tools. CI fails on any **high/critical** npm finding. | When ESLint / typescript-eslint move to minimatch 11 (Dependabot) |
| Public OpenStreetMap tile servers in development | Allowed for light use with attribution (D5). Production must switch provider. | Phase 6 |

