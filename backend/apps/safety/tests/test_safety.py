from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.accounts.models import User
from apps.audit.models import AuditLog
from apps.places.selectors import make_point
from apps.places.tests import factories as f
from apps.safety.geo import coarsen
from apps.safety.models import EmergencyContact, SafetyNotice
from apps.safety.services import save_safety_notice

pytestmark = pytest.mark.django_db


@pytest.fixture
def moderator():
    return User.objects.create_user("mod@example.com", "x" * 12, role=User.Role.MODERATOR)


def safety_notice(actor, severity="info", **extra):
    fields = {
        "notice_type": SafetyNotice.NoticeType.DISRUPTION,
        "severity": severity,
        "title": extra.pop("title", severity),
        "body": "Neutral description.",
        "valid_from": timezone.now() - timedelta(hours=1),
        "source": f.source(),
        "is_published": True,
    }
    fields.update(extra)
    return save_safety_notice(SafetyNotice(**fields), actor=actor)


def test_coarsen_rounds_to_about_200_metres():
    assert coarsen(-26.200813, 28.036534) == (-26.2, 28.036)


def test_location_is_coarsened_and_the_save_is_audited(moderator):
    n = safety_notice(moderator, display_location=make_point(-26.200813, 28.036534))
    assert (round(n.display_location.y, 6), round(n.display_location.x, 6)) == (-26.2, 28.036)
    assert AuditLog.objects.filter(action="safety_notice.create", entity_id=str(n.pk)).exists()


def test_current_notices_only_warnings_first(api_client, moderator):
    safety_notice(moderator, "info")
    safety_notice(moderator, "warning")
    safety_notice(
        moderator, "caution", title="expired", valid_until=timezone.now() - timedelta(minutes=1)
    )
    safety_notice(
        moderator, "caution", title="future", valid_from=timezone.now() + timedelta(days=1)
    )
    titles = [n["title"] for n in api_client.get("/api/v1/safety/notices").json()]
    assert titles == ["warning", "info"]


def test_emergency_contacts_come_from_the_sourced_file_in_order(api_client):
    call_command("import_emergency_contacts")
    call_command("import_emergency_contacts")  # idempotent
    body = api_client.get("/api/v1/safety/emergency-contacts").json()
    assert [c["phone"] for c in body] == ["10111", "10177", "112"]
    assert all(
        c["source"]["kind"] == "official" and c["source"]["url"].startswith("https://")
        for c in body
    )
    assert EmergencyContact.objects.count() == 3
