# 09 — Accounts and Login

## What it does
Optional accounts for passengers (saved places, report history) and **required** accounts with **MFA** for moderators and admins. **Browsing never requires an account.**

## User journeys
- **Register:** email + password (+ optional display name) → verification email → verified.
- **Log in:** email + password → (staff only) 6-digit authenticator code → signed in.
- **Forgot password:** enter email → "If an account exists, we've sent a link" → link (30 min, single use) → new password → **all sessions are logged out**.
- **My Account:** profile, change password, saved places and destinations, my reports, active sessions (log out other devices), download my data, delete account.

## How login works (beginner explanation)
1. The password is hashed with **Argon2id**, a slow, memory-hard algorithm, so stolen hashes are very expensive to crack. We never store or log the password itself.
2. After login, Django creates a **session** and sends a cookie that is:
   - `HttpOnly`: JavaScript cannot read it, so an XSS bug cannot steal it
   - `Secure`: sent over HTTPS only
   - `SameSite=Lax`: other websites cannot easily send it along
3. For any request that changes data, the frontend also sends a **CSRF token** header that another website could not know.
4. Each session is tracked in `user_sessions`, so you can see and revoke them.

## Where the code lives
| Side | Path |
|---|---|
| Backend | `backend/apps/accounts/` — `models.py` (User, UserSession, PasswordResetToken, MfaRecoveryCode, SavedPlace), `services/auth.py`, `services/mfa.py`, `services/password_reset.py`, `views.py`, `permissions.py` (`IsStaffWithMfa`, `IsAdmin`) |
| Frontend | `frontend/src/features/account/` — `LoginPage.tsx`, `RegisterPage.tsx`, `MfaPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`, `AccountPage.tsx`, `SessionsList.tsx`, `SavedPlaces.tsx` |
| Frontend | `frontend/src/app/AuthProvider.tsx` — calls `GET /auth/session`. **No tokens are kept in localStorage.** |

## Data
`users`, `user_sessions`, `password_reset_tokens`, `mfa_recovery_codes`, `saved_places`.

## API
See [api-contracts.md §3–4](../api-contracts.md).

## Rules and safeguards
| Control | Setting |
|---|---|
| Password | min 12 chars, max 128, rejects common passwords and passwords similar to the email |
| Login rate limit | 5/min per IP+email, 20/h per IP |
| Messages | Always "Invalid email or password"; registration and reset never confirm that an email exists |
| Staff MFA | TOTP (authenticator app) + 10 single-use recovery codes. **Staff cannot use any `/admin` endpoint until MFA is set up and verified in this session.** |
| Session lifetime | Passengers: 14 days sliding. Staff: 30 min idle / 8 h absolute. |
| Session ID | Rotated at login and at privilege change |
| Profile edits | Only `display_name`. `role`, `email`, `is_active` cannot be changed here (mass-assignment test). |
| Data collected | Email (required), display name (optional). Nothing else. |

## Security and privacy
- POPIA: data export (`GET /me/export`) and deletion (`DELETE /me`).
- MFA secrets are encrypted at rest. Recovery codes are stored hashed.

## Tests
Registration enumeration-safe; Argon2id hash stored; login lockout → 429; session cookie flags; CSRF missing → 403; reset token single-use and expiry; reset revokes sessions; staff without MFA → 403 on admin endpoints; `PATCH /me {"role":"admin"}` → 400 and role unchanged; user cannot revoke another user's session (404).

## Status
✅ Backend done · ✅ Frontend done · ✅ Tested (2026-11-26). Built as specified, with the choices in **D24**: Django's reset tokens (no token table), TOTP with an encrypted secret (`cryptography`), safety reports need a **confirmed email**, `SIGN_IN_REQUIRED` switch (off while testing), Mailpit in development. Code: `backend/apps/accounts/` (`services.py`, `mfa.py`, `middleware.py`, `permissions.py`, `views.py`); `frontend/src/features/account/` (`AccountPage.tsx`, `StaffMfa.tsx`, `EmailLinkPages.tsx`, `FirstLoginTour.tsx`) and `frontend/src/api/auth.ts`. The first-login tour (roadmap) shows 5 pop-ups with **Next** and **×**, remembered per account on the device. Not built yet: email change, "log out everywhere" on password *change* only signs out other devices (by design).
