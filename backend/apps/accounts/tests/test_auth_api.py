"""Accounts API (docs/features/09-accounts.md, "Tests")."""

import re

import pytest
from django.core import mail
from django.test import override_settings
from rest_framework.test import APIClient

from apps.accounts import mfa
from apps.accounts.models import SavedPlace, User, UserSession
from apps.places.tests import factories as f
from apps.reports.models import Report

pytestmark = pytest.mark.django_db

PASSWORD = "a-long-taxi-ride-home-42"


def browser():
    """A client that behaves like a real browser: CSRF is checked on every change."""
    return APIClient(enforce_csrf_checks=True)


def csrf(client):
    client.get("/api/v1/auth/csrf")
    return {"HTTP_X_CSRFTOKEN": client.cookies["csrftoken"].value}


def post(client, url, body=None):
    return client.post(url, body or {}, format="json", **csrf(client))


def signed_in(email="thabo@example.com", verified=True, **extra):
    user = User.objects.create_user(email, PASSWORD, **extra)
    if verified:
        from django.utils import timezone

        user.email_verified_at = timezone.now()
        user.save()
    client = browser()
    assert (
        post(client, "/api/v1/auth/login", {"email": email, "password": PASSWORD}).status_code
        == 200
    )
    return user, client


# --- Registration -------------------------------------------------------------------


def test_register_hashes_with_argon2_and_sends_a_verification_link():
    response = post(
        browser(), "/api/v1/auth/register", {"email": "Naledi@Example.com", "password": PASSWORD}
    )
    assert response.status_code == 202
    user = User.objects.get(email="naledi@example.com")
    assert user.password.startswith("argon2")
    assert user.email_verified_at is None
    assert len(mail.outbox) == 1 and "/account/verify?token=" in mail.outbox[0].body

    token = re.search(r"token=(\S+)", mail.outbox[0].body).group(1)
    assert post(browser(), "/api/v1/auth/verify-email", {"token": token}).status_code == 200
    user.refresh_from_db()
    assert user.email_verified_at is not None


def test_register_does_not_reveal_existing_emails():
    User.objects.create_user("taken@example.com", PASSWORD)
    new = post(
        browser(), "/api/v1/auth/register", {"email": "fresh@example.com", "password": PASSWORD}
    )
    taken = post(
        browser(), "/api/v1/auth/register", {"email": "taken@example.com", "password": PASSWORD}
    )
    assert new.status_code == taken.status_code == 202
    assert new.json() == taken.json()
    assert User.objects.filter(email="taken@example.com").count() == 1


def test_weak_and_email_like_passwords_are_rejected():
    for password in ["short", "password1234", "thabo@example.com1"]:
        response = post(
            browser(), "/api/v1/auth/register", {"email": "thabo@example.com", "password": password}
        )
        assert response.status_code == 400
    assert not User.objects.exists()


def test_bad_verification_token_is_rejected():
    assert post(browser(), "/api/v1/auth/verify-email", {"token": "nonsense"}).status_code == 400


# --- Login, session, logout -----------------------------------------------------------


def test_login_sets_an_httponly_session_and_session_endpoint_returns_the_user():
    user = User.objects.create_user("thabo@example.com", PASSWORD)
    client = browser()
    response = post(
        client, "/api/v1/auth/login", {"email": "THABO@example.com", "password": PASSWORD}
    )
    assert response.status_code == 200
    assert response.json()["mfa_required"] is False
    cookie = client.cookies["sessionid"]
    assert cookie["httponly"] and cookie["samesite"] == "Lax"
    me = client.get("/api/v1/auth/session").json()
    assert me["email"] == user.email and me["role"] == "user"
    assert UserSession.objects.filter(user=user, revoked_at__isnull=True).count() == 1


def test_wrong_password_and_unknown_email_get_the_same_answer():
    User.objects.create_user("thabo@example.com", PASSWORD)
    wrong = post(
        browser(),
        "/api/v1/auth/login",
        {"email": "thabo@example.com", "password": "nope-nope-nope"},
    )
    unknown = post(
        browser(),
        "/api/v1/auth/login",
        {"email": "ghost@example.com", "password": "nope-nope-nope"},
    )
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["detail"] == unknown.json()["detail"] == "Invalid email or password."


def test_login_is_rate_limited_per_email():
    User.objects.create_user("thabo@example.com", PASSWORD)
    client = browser()
    codes = [
        post(
            client,
            "/api/v1/auth/login",
            {"email": "thabo@example.com", "password": "wrong-wrong-wrong"},
        ).status_code
        for _ in range(6)
    ]
    assert codes[:5] == [401] * 5 and codes[5] == 429


def test_signed_out_session_endpoint_is_401_and_changes_need_csrf():
    assert browser().get("/api/v1/auth/session").status_code == 401
    _, client = signed_in()
    # No X-CSRFToken header: a forged request from another site is refused.
    assert client.patch("/api/v1/me", {"display_name": "T"}, format="json").status_code == 403


def test_logout_ends_the_session():
    user, client = signed_in()
    assert post(client, "/api/v1/auth/logout").status_code == 200
    assert client.get("/api/v1/auth/session").status_code == 401
    assert UserSession.objects.get(user=user).revoked_at is not None


# --- Password reset ---------------------------------------------------------------------


def _reset_link():
    body = mail.outbox[-1].body
    return re.search(r"uid=([^&]+)&token=(\S+)", body).groups()


def test_password_reset_is_single_use_and_signs_out_everywhere():
    user, other_device = signed_in()
    assert (
        post(browser(), "/api/v1/auth/password-reset/request", {"email": user.email}).status_code
        == 202
    )
    uid, token = _reset_link()
    new = "an-even-longer-ride-home-77"
    ok = post(
        browser(),
        "/api/v1/auth/password-reset/confirm",
        {"uid": uid, "token": token, "new_password": new},
    )
    assert ok.status_code == 200
    again = post(
        browser(),
        "/api/v1/auth/password-reset/confirm",
        {"uid": uid, "token": token, "new_password": "yet-another-one-99"},
    )
    assert again.status_code == 400
    # The device that was signed in before the reset is signed out.
    assert other_device.get("/api/v1/auth/session").status_code == 401
    user.refresh_from_db()
    assert user.check_password(new)


def test_password_reset_request_never_reveals_whether_the_email_exists():
    User.objects.create_user("thabo@example.com", PASSWORD)
    known = post(browser(), "/api/v1/auth/password-reset/request", {"email": "thabo@example.com"})
    unknown = post(browser(), "/api/v1/auth/password-reset/request", {"email": "ghost@example.com"})
    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert len(mail.outbox) == 1


# --- /me --------------------------------------------------------------------------------


def test_profile_only_changes_the_display_name():
    user, client = signed_in()
    response = client.patch(
        "/api/v1/me", {"display_name": "Thabo", "role": "admin"}, format="json", **csrf(client)
    )
    assert response.status_code == 400  # unknown field "role": mass assignment blocked
    ok = client.patch("/api/v1/me", {"display_name": "Thabo"}, format="json", **csrf(client))
    assert ok.status_code == 200 and ok.json()["display_name"] == "Thabo"
    user.refresh_from_db()
    assert user.role == "user"


def test_sign_out_other_devices_and_cannot_revoke_someone_elses_session():
    user, laptop = signed_in()
    phone = browser()
    post(phone, "/api/v1/auth/login", {"email": user.email, "password": PASSWORD})
    sessions = laptop.get("/api/v1/me/sessions").json()
    assert len(sessions) == 2 and sum(s["current"] for s in sessions) == 1

    _, stranger = signed_in("stranger@example.com")
    mine = next(s for s in sessions if not s["current"])
    assert stranger.delete(f"/api/v1/me/sessions/{mine['id']}", **csrf(stranger)).status_code == 404

    laptop.delete("/api/v1/me/sessions", **csrf(laptop))
    assert phone.get("/api/v1/auth/session").status_code == 401
    assert laptop.get("/api/v1/auth/session").status_code == 200


def test_saved_places_are_private_to_their_owner():
    rank = f.place("Bree")
    _, client = signed_in()
    created = post(
        client, "/api/v1/me/saved-places", {"label": "Work rank", "place_id": str(rank.id)}
    )
    assert created.status_code == 201 and created.json()["place"]["name"] == "Bree"
    _, stranger = signed_in("stranger@example.com")
    assert stranger.get("/api/v1/me/saved-places").json() == []
    saved_id = created.json()["id"]
    assert (
        stranger.delete(f"/api/v1/me/saved-places/{saved_id}", **csrf(stranger)).status_code == 404
    )
    assert client.delete(f"/api/v1/me/saved-places/{saved_id}", **csrf(client)).status_code == 204


def test_my_reports_show_status_but_never_moderator_notes():
    user, client = signed_in()
    Report.objects.create(
        reporter=user,
        report_type="harassment",
        description="Something happened here.",
        resolution_note="internal note",
    )
    Report.objects.create(report_type="other", description="Someone else's report.")
    body = client.get("/api/v1/me/reports").json()
    assert len(body) == 1 and body[0]["status"] == "submitted"
    assert "resolution_note" not in body[0] and "internal note" not in str(body)


def test_export_and_delete_my_account():
    rank = f.place("Bree")
    user, client = signed_in()
    SavedPlace.objects.create(user=user, label="Home rank", place=rank)
    report = Report.objects.create(
        reporter=user, report_type="other", description="Something is wrong here."
    )
    export = client.get("/api/v1/me/export")
    assert export.status_code == 200 and export.json()["account"]["email"] == user.email
    assert export.json()["saved_places"][0]["label"] == "Home rank"

    assert (
        client.delete(
            "/api/v1/me", {"password": "wrong-password-x"}, format="json", **csrf(client)
        ).status_code
        == 400
    )
    assert (
        client.delete(
            "/api/v1/me", {"password": PASSWORD}, format="json", **csrf(client)
        ).status_code
        == 204
    )
    assert not User.objects.filter(pk=user.pk).exists()
    report.refresh_from_db()
    assert report.reporter is None  # the report stays for moderators, the link to the person goes


# --- Safety reports need a confirmed account (D8) ---------------------------------------


def test_safety_report_needs_a_confirmed_email():
    _, unverified = signed_in("new@example.com", verified=False)
    body = {"report_type": "harassment", "description": "A driver shouted at passengers here."}
    response = post(unverified, "/api/v1/reports", body)
    assert response.status_code == 403 and response.json()["type"] == "email_not_verified"
    _, verified = signed_in()
    assert post(verified, "/api/v1/reports", body).status_code == 201


# --- SIGN_IN_REQUIRED (testing stage off, launch on) ------------------------------------


@override_settings(SIGN_IN_REQUIRED=True)
def test_sign_in_required_keeps_ranks_search_and_safety_open():
    anon = browser()
    assert anon.get("/api/v1/routes/search", {"to_q": "Rosebank"}).status_code == 401
    assert anon.get("/api/v1/pickup-notices").status_code == 401
    assert anon.get("/api/v1/alerts", {"lat": -26.2, "lng": 28.04}).status_code == 401
    # Always open: finding ranks, searching places, safety and emergency information.
    assert anon.get("/api/v1/places/nearby", {"lat": -26.2, "lng": 28.04}).status_code == 200
    assert anon.get("/api/v1/places/search", {"q": "Bree"}).status_code == 200
    assert anon.get("/api/v1/safety/emergency-contacts").status_code == 200
    assert anon.get("/api/v1/safety/notices").status_code == 200
    _, client = signed_in()
    assert client.get("/api/v1/routes/search", {"to_q": "Rosebank"}).status_code == 200


def test_everything_stays_open_while_testing():
    assert browser().get("/api/v1/routes/search", {"to_q": "Rosebank"}).status_code == 200


# --- Staff two-step verification ---------------------------------------------------------


def test_staff_must_set_up_and_pass_mfa():
    staff, client = signed_in("mod@example.com", role=User.Role.MODERATOR)
    login = post(
        browser(), "/api/v1/auth/login", {"email": staff.email, "password": PASSWORD}
    ).json()
    assert login["mfa_required"] is True and login["mfa_setup_required"] is True
    # Not yet verified: no staff endpoints.
    assert client.get("/api/v1/admin/reports").status_code == 403

    setup = post(client, "/api/v1/auth/mfa/setup").json()
    assert setup["otpauth_url"].startswith("otpauth://totp/")
    assert post(client, "/api/v1/auth/mfa/confirm", {"code": "000000"}).status_code == 400
    confirmed = post(client, "/api/v1/auth/mfa/confirm", {"code": mfa.totp(setup["secret"])})
    assert confirmed.status_code == 200 and len(confirmed.json()["recovery_codes"]) == 10
    staff.refresh_from_db()
    assert (
        staff.mfa_enabled and setup["secret"] not in staff.mfa_secret_encrypted
    )  # encrypted at rest
    assert client.get("/api/v1/admin/reports").status_code == 200

    # A new sign-in needs the code again; a recovery code works once.
    phone = browser()
    post(phone, "/api/v1/auth/login", {"email": staff.email, "password": PASSWORD})
    assert phone.get("/api/v1/admin/reports").status_code == 403
    recovery = confirmed.json()["recovery_codes"][0]
    assert post(phone, "/api/v1/auth/mfa/verify", {"recovery_code": recovery}).status_code == 200
    assert phone.get("/api/v1/admin/reports").status_code == 200
    third = browser()
    post(third, "/api/v1/auth/login", {"email": staff.email, "password": PASSWORD})
    assert post(third, "/api/v1/auth/mfa/verify", {"recovery_code": recovery}).status_code == 400


def test_totp_matches_the_rfc_6238_test_vector():
    # RFC 6238 appendix B: secret "12345678901234567890", T=59 -> 94287082 (8 digits);
    # RankUp uses 6 digits, which are the last 6.
    import base64

    secret = base64.b32encode(b"12345678901234567890").decode()
    assert mfa.totp(secret, at=59) == "287082"
