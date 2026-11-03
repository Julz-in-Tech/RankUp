"""Read-only queries for taxi routes."""

from django.conf import settings
from django.db.models import Case, IntegerField, Q, Value, When

from apps.core.verification import VerificationStatus
from apps.places.selectors import public_places
from apps.taxi_routes.models import TaxiRoute

TRUSTED = [VerificationStatus.OFFICIAL, VerificationStatus.VERIFIED]


def public_routes():
    """Published routes from published ranks; no test data in production."""
    qs = TaxiRoute.objects.filter(
        is_published=True, deleted_at__isnull=True, origin_place__in=public_places()
    ).select_related("origin_place", "origin_place__category", "source")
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
