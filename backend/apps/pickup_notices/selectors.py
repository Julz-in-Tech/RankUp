from django.conf import settings
from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.measure import D
from django.db.models import Q
from django.utils import timezone

from apps.pickup_notices.models import PickupNotice
from apps.places.selectors import make_point


def public_notices():
    """Published, not deleted and not expired (expired notices disappear on their own)."""
    qs = (
        PickupNotice.objects.filter(is_published=True, deleted_at__isnull=True)
        .filter(Q(expires_at__isnull=True) | Q(expires_at__gt=timezone.now()))
        .select_related("source", "place", "area")
        .prefetch_related("services")
    )
    if not settings.ALLOW_DEV_FIXTURES:
        qs = qs.exclude(is_dev_fixture=True)
    return qs


def find_notices(
    *, lat=None, lng=None, radius_m=10_000, area_id=None, service=None, notice_type=None
):
    qs = public_notices()
    if service:
        qs = qs.filter(services__code=service)
    if notice_type:
        qs = qs.filter(notice_type=notice_type)
    if area_id:
        qs = qs.filter(Q(area_id=area_id) | Q(place__area_id=area_id))
    if lat is not None and lng is not None:
        point = make_point(lat, lng)
        return (
            qs.filter(location__dwithin=(point, D(m=radius_m)))
            .annotate(distance=Distance("location", point))
            .order_by("distance")
        )
    return qs.order_by("-reported_at")
