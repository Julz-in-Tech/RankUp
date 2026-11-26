"""Submitting and reviewing taxi fares (D25). Every review is audited."""

from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.audit.services import record_action
from apps.core.models import DataSource
from apps.taxi_routes.models import TaxiFare
from apps.taxi_routes.selectors import public_routes

PASSENGER_SOURCE = "Fares reported by RankUp passengers"
MIN_FARE, MAX_FARE = Decimal("1"), Decimal("2000")


def _matching_route(origin_place, destination):
    return (
        public_routes()
        .filter(origin_place=origin_place, destination_label__iexact=destination)
        .first()
    )


def submit_fare(*, user, origin_place, destination, amount):
    """Save a passenger's fare for review.

    Nothing is shown to others until a moderator approves it.
    """
    destination = " ".join(destination.split())
    if not MIN_FARE <= amount <= MAX_FARE:
        raise ValidationError({"amount": [f"Enter a fare between R{MIN_FARE} and R{MAX_FARE}."]})
    if origin_place.category.code not in {"taxi_rank", "taxi_stop", "long_distance_bus_terminal"}:
        raise ValidationError({"origin_place_id": ["Choose a taxi rank."]})
    source, _ = DataSource.objects.get_or_create(
        name=PASSENGER_SOURCE, defaults={"kind": DataSource.Kind.COMMUNITY}
    )
    signed_in = getattr(user, "is_authenticated", False)
    return TaxiFare.objects.create(
        origin_place=origin_place,
        destination_label=destination,
        route=_matching_route(origin_place, destination),
        amount=amount,
        reported_on=timezone.localdate(),
        source=source,
        reporter=user if signed_in else None,
    )


@transaction.atomic
def review_fare(fare, *, actor, approve, note=""):
    if fare.review_status != TaxiFare.Review.PENDING:
        raise ValidationError("This fare has already been reviewed.")
    fare.review_status = TaxiFare.Review.APPROVED if approve else TaxiFare.Review.REJECTED
    fare.reviewed_by = actor
    fare.reviewed_at = timezone.now()
    fare.review_note = note
    if approve and fare.route_id is None:
        fare.route = _matching_route(fare.origin_place, fare.destination_label)
    fare.save()
    record_action(
        actor=actor,
        action="taxi_fare.approve" if approve else "taxi_fare.reject",
        entity=fare,
        changes={"amount": str(fare.amount), "destination": fare.destination_label},
    )
    return fare


def current_fares():
    """Approved fares, newest first (callers keep the first per rank and destination)."""
    return (
        TaxiFare.objects.filter(review_status=TaxiFare.Review.APPROVED)
        .select_related("origin_place", "source")
        .order_by("-reported_on", "-created_at")
    )
