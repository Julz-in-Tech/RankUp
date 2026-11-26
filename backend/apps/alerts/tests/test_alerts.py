from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.alerts.models import AlertVote, CommunityAlert
from apps.alerts.services import hide_alert
from apps.audit.models import AuditLog

pytestmark = pytest.mark.django_db

URL = "/api/v1/alerts"
BREE = {"lat": -26.200813, "lng": 28.036534}


def phone(ip):
    """A client that looks like a different phone (different IP address)."""
    return APIClient(enforce_csrf_checks=True, REMOTE_ADDR=ip)


def report(client, alert_type="taxi_strike", at=BREE):
    return client.post(URL, {"alert_type": alert_type, "location": at}, format="json")


def nearby(client, at=BREE, radius_m=2000):
    return client.get(URL, {"lat": at["lat"], "lng": at["lng"], "radius_m": radius_m}).json()


def test_report_shows_up_at_once_labelled_unconfirmed_with_a_rounded_location():
    response = report(phone("10.0.0.1"))
    assert response.status_code == 201
    [alert] = nearby(phone("10.0.0.2"))
    assert alert["alert_type_label"] == "Taxi strike or shutdown"
    assert alert["status_label"] == "Reported by the community – not confirmed"
    assert alert["location"] == {"lat": -26.2, "lng": 28.036}  # never the exact spot
    assert alert["still_there_count"] == 1


def test_no_ip_address_is_stored():
    report(phone("203.0.113.77"))
    alert = CommunityAlert.objects.get()
    assert "203.0.113.77" not in alert.reporter_key and len(alert.reporter_key) == 64


def test_free_text_and_unknown_types_are_rejected():
    assert (
        phone("10.0.0.1")
        .post(URL, {"alert_type": "taxi_strike", "location": BREE, "note": "x"}, format="json")
        .status_code
        == 400
    )
    assert report(phone("10.0.0.1"), alert_type="made_up_type").status_code == 400


def test_same_event_nearby_confirms_instead_of_duplicating():
    report(phone("10.0.0.1"))
    response = report(phone("10.0.0.2"), at={"lat": -26.2015, "lng": 28.0372})  # ~100 m away
    assert response.status_code == 200 and response.json()["created"] is False
    assert CommunityAlert.objects.count() == 1
    assert CommunityAlert.objects.get().still_there_count == 2


def test_different_type_or_far_away_is_a_new_alert():
    report(phone("10.0.0.1"))
    report(phone("10.0.0.2"), alert_type="road_closed")
    report(phone("10.0.0.3"), at={"lat": -26.15, "lng": 28.04})
    assert CommunityAlert.objects.count() == 3


def test_one_vote_per_person_and_votes_can_change():
    report(phone("10.0.0.1"))
    alert_id = CommunityAlert.objects.get().id
    voter = phone("10.0.0.9")
    vote_url = f"{URL}/{alert_id}/votes"
    voter.post(vote_url, {"vote": "still_there"}, format="json")
    voter.post(vote_url, {"vote": "still_there"}, format="json")
    alert = CommunityAlert.objects.get()
    assert alert.still_there_count == 2
    voter.post(vote_url, {"vote": "gone"}, format="json")
    alert.refresh_from_db()
    assert (alert.still_there_count, alert.gone_count) == (1, 1)
    assert AlertVote.objects.count() == 1


def test_enough_gone_votes_remove_the_alert():
    report(phone("10.0.0.1"))
    alert_id = CommunityAlert.objects.get().id
    for ip in ("10.0.0.5", "10.0.0.6"):
        phone(ip).post(f"{URL}/{alert_id}/votes", {"vote": "gone"}, format="json")
    assert nearby(phone("10.0.0.7")) == []


def test_alerts_expire_and_never_live_beyond_24_hours():
    report(phone("10.0.0.1"), alert_type="no_taxis")  # 1 hour lifetime
    alert = CommunityAlert.objects.get()
    assert alert.expires_at - alert.created_at <= timedelta(hours=1, seconds=1)
    CommunityAlert.objects.update(created_at=timezone.now() - timedelta(hours=23, minutes=30))
    phone("10.0.0.2").post(f"{URL}/{alert.id}/votes", {"vote": "still_there"}, format="json")
    alert.refresh_from_db()
    assert alert.expires_at <= alert.created_at + timedelta(hours=24)
    CommunityAlert.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
    assert nearby(phone("10.0.0.3")) == []


def test_reporting_is_rate_limited_per_phone():
    sender = phone("10.0.0.1")
    codes = [
        report(sender, at={"lat": -26.2 + i * 0.05, "lng": 28.04}).status_code for i in range(6)
    ]
    assert codes == [201] * 5 + [429]


def test_moderator_can_hide_an_alert_and_it_is_audited():
    report(phone("10.0.0.1"))
    mod = User.objects.create_user("mod@example.com", "x" * 12, role=User.Role.MODERATOR)
    hide_alert(CommunityAlert.objects.get(), actor=mod, reason="False report.")
    assert nearby(phone("10.0.0.2")) == []
    assert AuditLog.objects.filter(action="alert.hide").count() == 1


def test_alert_types_endpoint_lists_the_fixed_choices():
    codes = [t["code"] for t in phone("10.0.0.1").get(f"{URL}/types").json()]
    assert {"taxi_strike", "police", "unsafe", "heavy_traffic"} <= set(codes)
    assert "made_up_type" not in codes


@pytest.mark.parametrize(
    ("alert_type", "label", "hours"),
    [
        ("police", "Police or roadblock ahead", 1),
        ("unsafe", "Unsafe here – be alert", 2),
        ("heavy_traffic", "Heavy traffic", 1),
    ],
)
def test_new_alert_types_are_short_lived(alert_type, label, hours):
    response = report(phone("10.0.0.1"), alert_type=alert_type)
    assert response.status_code == 201
    assert response.json()["alert"]["alert_type_label"] == label
    alert = CommunityAlert.objects.get()
    assert alert.expires_at - alert.created_at <= timedelta(hours=hours, seconds=1)
