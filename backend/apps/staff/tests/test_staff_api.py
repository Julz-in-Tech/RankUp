"""Staff API for the admin dashboard (api-contracts.md §5, D6)."""

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts import mfa
from apps.accounts.models import User
from apps.alerts.models import CommunityAlert
from apps.audit.models import AuditLog
from apps.reports.models import Report
from apps.safety.models import SafetyNotice

pytestmark = pytest.mark.django_db

PASSWORD = "a-long-taxi-ride-home-42"


def staff_client(email="mod@example.com", role=User.Role.MODERATOR):
    """A moderator or admin who has set up MFA and passed it in this session."""
    user = User.objects.create_user(email, PASSWORD, role=role)
    secret = mfa.new_secret()
    user.mfa_secret_encrypted = mfa.encrypt_secret(secret)
    user.mfa_enabled = True
    user.save()
    client = APIClient(enforce_csrf_checks=True)
    client.get("/api/v1/auth/csrf")
    client.defaults["HTTP_X_CSRFTOKEN"] = client.cookies["csrftoken"].value
    client.post("/api/v1/auth/login", {"email": email, "password": PASSWORD}, format="json")
    client.defaults["HTTP_X_CSRFTOKEN"] = client.cookies["csrftoken"].value
    assert (
        client.post(
            "/api/v1/auth/mfa/verify", {"code": mfa.totp(secret)}, format="json"
        ).status_code
        == 200
    )
    client.defaults["HTTP_X_CSRFTOKEN"] = client.cookies["csrftoken"].value
    return user, client


def test_passengers_and_anonymous_users_cannot_use_staff_endpoints():
    assert APIClient().get("/api/v1/admin/reports").status_code == 401
    User.objects.create_user("p@example.com", PASSWORD)
    client = APIClient()
    client.post(
        "/api/v1/auth/login", {"email": "p@example.com", "password": PASSWORD}, format="json"
    )
    assert client.get("/api/v1/admin/reports").status_code == 403


def test_moderation_queue_transitions_and_409_on_a_forbidden_move():
    mod, client = staff_client()
    report = Report.objects.create(
        report_type="other", description="The rank has moved across the road."
    )
    queue = client.get("/api/v1/admin/reports", {"status": "submitted"}).json()
    assert [r["id"] for r in queue["results"]] == [str(report.id)]

    url = f"/api/v1/admin/reports/{report.id}/transition"
    assert (
        client.post(url, {"to_status": "accepted"}, format="json").status_code == 409
    )  # must be reviewed first
    assert client.post(url, {"to_status": "in_review"}, format="json").status_code == 200
    done = client.post(
        url, {"to_status": "rejected", "note": "Rank is where we show it."}, format="json"
    )
    assert done.status_code == 200 and done.json()["status"] == "rejected"
    assert AuditLog.objects.filter(actor=mod, action__startswith="report.").count() == 2


def test_hide_alert_and_publish_a_safety_notice_are_audited():
    mod, client = staff_client()
    from apps.places.selectors import make_point

    alert = CommunityAlert.objects.create(
        alert_type="taxi_strike",
        location=make_point(-26.2, 28.04),
        expires_at=timezone.now() + timezone.timedelta(hours=2),
        last_confirmed_at=timezone.now(),
        reporter_key="k",
    )
    assert (
        client.post(
            f"/api/v1/admin/alerts/{alert.id}/hide", {"reason": "False report"}, format="json"
        ).status_code
        == 200
    )
    created = client.post(
        "/api/v1/admin/safety-notices",
        {
            "notice_type": "disruption",
            "severity": "warning",
            "title": "Taxi shutdown in the CBD",
            "body": "Associations announced a shutdown. Plan another way to travel.",
            "source_name": "Association statement, 26 Nov 2026",
            "lat": -26.200813,
            "lng": 28.036534,
        },
        format="json",
    )
    assert created.status_code == 201
    notice = SafetyNotice.objects.get()
    assert notice.is_published and notice.verified_by == mod
    assert round(notice.display_location.y, 6) == -26.2  # coarsened
    assert {"alert.hide", "safety_notice.create"} <= set(
        AuditLog.objects.values_list("action", flat=True)
    )
    # It is now public.
    assert [n["title"] for n in APIClient().get("/api/v1/safety/notices").json()] == [
        "Taxi shutdown in the CBD"
    ]


def test_only_admins_manage_users_and_never_their_own_role():
    _, moderator = staff_client()
    assert moderator.get("/api/v1/admin/users").status_code == 403
    admin, client = staff_client("admin@example.com", role=User.Role.ADMIN)
    passenger = User.objects.create_user("p@example.com", PASSWORD)
    promoted = client.patch(
        f"/api/v1/admin/users/{passenger.id}", {"role": "moderator"}, format="json"
    )
    assert promoted.status_code == 200 and promoted.json()["role"] == "moderator"
    assert (
        client.patch(f"/api/v1/admin/users/{admin.id}", {"role": "user"}, format="json").status_code
        == 403
    )
    assert AuditLog.objects.filter(action="user.update").count() == 1


def test_moderators_see_only_their_own_audit_rows():
    mod, client = staff_client()
    other, _ = staff_client("mod2@example.com")
    AuditLog.objects.create(
        actor=other, actor_role="moderator", action="x.y", entity_type="t", entity_id="1"
    )
    AuditLog.objects.create(
        actor=mod, actor_role="moderator", action="mine", entity_type="t", entity_id="2"
    )
    actions = [r["action"] for r in client.get("/api/v1/admin/audit-log").json()["results"]]
    assert "mine" in actions and "x.y" not in actions


def test_stats():
    _, client = staff_client()
    Report.objects.create(report_type="other", description="Something is wrong here.")
    assert client.get("/api/v1/admin/stats").json()["reports_waiting"] == 1
