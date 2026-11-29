"""Sign-in through Vercel's /api forwarding, as in production (docs/deployment.md).

In production the browser only talks to the Vercel address (e.g. https://rankup.vercel.app).
Vercel forwards /api to Render, so Django sees:
- Host: rankup-api-8fjn.onrender.com (Render's own address),
- Origin: the Vercel address (where the page is),
- X-Forwarded-Proto: https.

CSRF protection stays on. A signed-in change is accepted only when the Vercel address is in
CSRF_TRUSTED_ORIGINS (Render env var DJANGO_CSRF_TRUSTED_ORIGINS) and the token matches.
"""

import pytest
from django.test import override_settings
from rest_framework.test import APIClient

from apps.accounts.models import User

pytestmark = pytest.mark.django_db

RENDER_HOST = "rankup-api-8fjn.onrender.com"
SITE = "https://rankup.vercel.app"
PASSWORD = "a-long-taxi-ride-home-42"

PRODUCTION_LIKE = {
    "ALLOWED_HOSTS": [RENDER_HOST],
    "SECURE_PROXY_SSL_HEADER": ("HTTP_X_FORWARDED_PROTO", "https"),
    "SESSION_COOKIE_SECURE": True,
    "CSRF_COOKIE_SECURE": True,
}


def through_vercel(origin=SITE):
    """Headers on every request Vercel forwards from a page on `origin`."""
    return {"HTTP_HOST": RENDER_HOST, "HTTP_X_FORWARDED_PROTO": "https", "HTTP_ORIGIN": origin}


def sign_in(client, origin=SITE):
    User.objects.create_user("thabo@example.com", PASSWORD)
    client.get("/api/v1/auth/csrf", **through_vercel(origin))
    token = client.cookies["csrftoken"].value
    response = client.post(
        "/api/v1/auth/login",
        {"email": "thabo@example.com", "password": PASSWORD},
        format="json",
        HTTP_X_CSRFTOKEN=token,
        **through_vercel(origin),
    )
    assert response.status_code == 200
    return response, client.cookies["csrftoken"].value


def change_name(client, token, origin=SITE):
    return client.patch(
        "/api/v1/me",
        {"display_name": "Thabo"},
        format="json",
        HTTP_X_CSRFTOKEN=token,
        **through_vercel(origin),
    )


@override_settings(**PRODUCTION_LIKE, CSRF_TRUSTED_ORIGINS=[SITE])
def test_signed_in_change_through_vercel_is_accepted():
    client = APIClient(enforce_csrf_checks=True)
    _, token = sign_in(client)
    assert client.get("/api/v1/auth/session", **through_vercel()).status_code == 200
    assert change_name(client, token).status_code == 200


@override_settings(**PRODUCTION_LIKE, CSRF_TRUSTED_ORIGINS=[SITE])
def test_cookies_are_first_party_secure_and_the_session_is_httponly():
    response, _ = sign_in(APIClient(enforce_csrf_checks=True))
    session = response.cookies["sessionid"]
    assert session["httponly"] and session["secure"]
    assert session["samesite"] == "Lax"
    # No Domain: the browser keeps the cookie for the Vercel address it called, so it is
    # sent back on the next /api request (first-party), never to onrender.com directly.
    assert session["domain"] == ""
    assert response.cookies["csrftoken"]["secure"]


@override_settings(**PRODUCTION_LIKE, CSRF_TRUSTED_ORIGINS=[SITE])
def test_a_page_on_another_site_is_refused_even_with_a_token():
    client = APIClient(enforce_csrf_checks=True)
    _, token = sign_in(client)
    assert change_name(client, token, origin="https://evil.example").status_code == 403


@override_settings(**PRODUCTION_LIKE, CSRF_TRUSTED_ORIGINS=[SITE])
def test_a_change_without_the_csrf_token_is_refused():
    client = APIClient(enforce_csrf_checks=True)
    sign_in(client)
    response = client.patch("/api/v1/me", {"display_name": "T"}, format="json", **through_vercel())
    assert response.status_code == 403


@override_settings(**PRODUCTION_LIKE, CSRF_TRUSTED_ORIGINS=[])
def test_without_the_vercel_address_in_trusted_origins_changes_fail():
    """What happens if DJANGO_CSRF_TRUSTED_ORIGINS on Render is missing or wrong."""
    client = APIClient(enforce_csrf_checks=True)
    _, token = sign_in(client)
    assert change_name(client, token).status_code == 403
