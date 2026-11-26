"""Read-only queries for taxi routes."""

from django.conf import settings
from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.measure import D
from django.db.models import Case, IntegerField, Q, Value, When

from apps.core.verification import VerificationStatus
from apps.places.selectors import make_point, public_places
from apps.taxi_routes.models import TaxiRoute

TRUSTED = [VerificationStatus.OFFICIAL, VerificationStatus.VERIFIED]


def public_routes():
    """Published routes from published ranks; no test data in production."""
    qs = (
        TaxiRoute.objects.filter(
            is_published=True, deleted_at__isnull=True, origin_place__in=public_places()
        )
        .select_related("origin_place", "origin_place__category", "source")
        .prefetch_related("fares__source")
    )
    if not settings.ALLOW_DEV_FIXTURES:
        qs = qs.exclude(is_dev_fixture=True)
    return qs


def routes_to(destination):
    """Routes whose destination matches the text, verified ones first (decision D20)."""
    text = destination.strip()
    return (
        public_routes()
        .filter(Q(destination_label__icontains=text) | Q(destination_area__name__icontains=text))
        .annotate(
            trust=Case(
                When(verification_status__in=TRUSTED, then=Value(0)),
                default=Value(1),
                output_field=IntegerField(),
            )
        )
        .order_by("trust", "origin_place__name")
    )


# How far a passenger is expected to walk (or take a short hop) to reach a rank.
DEFAULT_RANK_RADIUS_M = 3000


def search_routes(*, to_text, lat=None, lng=None, radius_m=DEFAULT_RANK_RADIUS_M):
    """Route finder (docs/features/04-taxi-routes.md, "How route search works").

    1. Routes whose destination wording or area matches `to_text`.
    2. With a starting point: only routes from ranks within `radius_m`, closest rank
       first (verified/official still ranked above community reports).
    It never calculates transfers or travel times.
    """
    qs = routes_to(to_text)
    if lat is None or lng is None:
        return qs
    point = make_point(lat, lng)
    return (
        qs.filter(origin_place__location__dwithin=(point, D(m=radius_m)))
        .annotate(distance=Distance("origin_place__location", point))
        .order_by("trust", "distance", "origin_place__name")
    )


def routes_from_place(place):
    return public_routes().filter(origin_place=place).order_by("destination_label")
