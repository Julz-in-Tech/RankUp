from django.conf import settings
from django.contrib.gis.measure import D
from django.db.models import Q
from django.utils import timezone

from apps.places.selectors import make_point
from apps.safety.models import EmergencyContact, SafetyNotice


def public_safety_notices(*, lat=None, lng=None, radius_m=20_000, area_id=None):
    """Current notices: published, started, not yet expired. Warnings first."""
    now = timezone.now()
    qs = (
        SafetyNotice.objects.filter(is_published=True, deleted_at__isnull=True, valid_from__lte=now)
        .filter(Q(valid_until__isnull=True) | Q(valid_until__gt=now))
        .select_related("source", "area")
    )
    if not settings.ALLOW_DEV_FIXTURES:
        qs = qs.exclude(is_dev_fixture=True)
    if area_id:
        qs = qs.filter(area_id=area_id)
    if lat is not None and lng is not None:
        # Notices without a map point apply to a whole area, so they are always included.
        point = make_point(lat, lng)
        qs = qs.filter(
            Q(display_location__isnull=True) | Q(display_location__dwithin=(point, D(m=radius_m)))
        )
    severity_rank = {"warning": 0, "caution": 1, "info": 2}
    return sorted(qs, key=lambda n: (severity_rank.get(n.severity, 3), -n.valid_from.timestamp()))


def emergency_contacts():
    return EmergencyContact.objects.select_related("source").all()
