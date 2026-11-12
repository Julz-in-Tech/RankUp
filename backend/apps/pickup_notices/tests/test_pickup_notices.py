from datetime import timedelta

import pytest
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.utils import timezone

from apps.audit.models import AuditLog
from apps.core.models import DataSource
from apps.pickup_notices.models import EhailingService, PickupNotice
from apps.pickup_notices.services import save_notice
from apps.places.tests import factories as f

pytestmark = pytest.mark.django_db

LIST = "/api/v1/pickup-notices"
T = PickupNotice.NoticeType


def notice(notice_type=T.REPORTED_DISPUTE, place=None, src_kind=DataSource.Kind.NEWS, **extra):
    n = PickupNotice(
        notice_type=notice_type,
        title=extra.pop("title", "A notice"),
        description="Something passengers should know.",
        place=place or f.place("Station", category="gautrain_station"),
        reported_at=timezone.now(),
        source=f.source(src_kind),
        is_published=True,
        **extra,
    )
    return save_notice(n)


def test_official_restriction_needs_an_official_source():
    with pytest.raises(ValidationError):
        notice(T.OFFICIAL_RESTRICTION, src_kind=DataSource.Kind.NEWS)
    assert notice(T.OFFICIAL_RESTRICTION, src_kind=DataSource.Kind.OFFICIAL).pk


def test_temporary_disruption_needs_an_expiry():
    with pytest.raises(ValidationError):
        notice(T.TEMPORARY_DISRUPTION)


def test_location_is_copied_from_the_place():
    n = notice()
    assert n.location.coords == n.place.location.coords


def test_expired_and_unpublished_notices_are_hidden(api_client):
    notice(title="Current")
    notice(
        T.TEMPORARY_DISRUPTION, title="Expired", expires_at=timezone.now() - timedelta(minutes=1)
    )
    notice(title="Draft").__class__.objects.filter(title="Draft").update(is_published=False)
    titles = [n["title"] for n in api_client.get(LIST).json()]
    assert titles == ["Current"]


def test_nearby_search_returns_badge_label_and_distance(api_client):
    notice(place=f.place("Near", at=f.ONE_KM_NORTH), title="Near")
    notice(place=f.place("Far", at=f.TWENTY_KM_NORTH), title="Far")
    body = api_client.get(LIST, {"lat": f.CBD[0], "lng": f.CBD[1], "radius_m": 5000}).json()
    assert [n["title"] for n in body] == ["Near"]
    assert body[0]["notice_type_label"] == "Reported issue – check before you go"
    assert 900 < body[0]["distance_m"] < 1100


def test_service_filter():
    n = notice(title="Uber only")
    n.services.set([EhailingService.objects.get(code="uber")])
    notice(title="Everyone")
    from rest_framework.test import APIClient

    titles = [x["title"] for x in APIClient().get(LIST, {"service": "uber"}).json()]
    assert titles == ["Uber only"]


def test_staff_edits_are_audited():
    from apps.accounts.models import User

    mod = User.objects.create_user("mod@example.com", "x" * 12, role=User.Role.MODERATOR)
    n = PickupNotice(
        notice_type=T.UNVERIFIED_REPORT,
        title="t",
        description="d",
        place=f.place(),
        reported_at=timezone.now(),
        source=f.source(),
    )
    save_notice(n, actor=mod)
    row = AuditLog.objects.get()
    assert (row.action, row.actor_role, row.entity_id) == (
        "pickup_notice.create",
        "moderator",
        str(n.pk),
    )


def test_import_command_loads_the_sourced_notices():
    call_command("import_places")
    call_command("import_pickup_notices")
    notices = PickupNotice.objects.all()
    assert notices.count() == 3
    assert all(n.source.kind == DataSource.Kind.NEWS and n.source.url for n in notices)
    assert not notices.filter(notice_type=T.OFFICIAL_RESTRICTION).exists()
    call_command("import_pickup_notices")  # running it again does not duplicate
    assert PickupNotice.objects.count() == 3
