"""Taxi routes: which rank has taxis to which destination (docs/features/04-taxi-routes.md).

First slice only: a route from a rank to a destination, with the verification
block. Operators, variations and stops (docs/database.md) come with the full
route finder.
"""

from django.conf import settings
from django.db import models

from apps.core.models import SoftDeleteModel, TimeStampedModel, UUIDModel
from apps.core.verification import VerifiedContent


class TaxiRoute(UUIDModel, TimeStampedModel, SoftDeleteModel, VerifiedContent):
    origin_place = models.ForeignKey(
        "places.TransportPlace", on_delete=models.PROTECT, related_name="routes_from"
    )
    destination_area = models.ForeignKey(
        "geo.Area", on_delete=models.SET_NULL, null=True, blank=True, related_name="routes_to"
    )
    # The wording on the taxi or used by marshals and drivers, e.g. "Rosebank".
    destination_label = models.CharField(max_length=120)
    direction_notes = models.TextField(blank=True)
    passenger_instructions = models.TextField(blank=True)
    external_ref = models.CharField(max_length=100, blank=True)  # for repeatable imports

    class Meta:
        db_table = "taxi_routes"
        ordering = ["destination_label"]

    def __str__(self):
        return f"{self.origin_place} → {self.destination_label}"


class TaxiFare(UUIDModel, TimeStampedModel):
    """What a taxi trip cost, as reported by someone (docs/features/19-fares.md, D25).

    Taxi fares differ by route and association and change often, so every fare keeps
    who reported it and when. Fares from passengers wait for a moderator ("pending")
    before anyone else sees them; they are always shown as "not confirmed".
    """

    class Review(models.TextChoices):
        PENDING = "pending", "Waiting for review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    origin_place = models.ForeignKey(
        "places.TransportPlace", on_delete=models.PROTECT, related_name="taxi_fares"
    )
    destination_label = models.CharField(max_length=80)
    # Linked when a published route from the same rank has this destination.
    route = models.ForeignKey(
        TaxiRoute, on_delete=models.SET_NULL, null=True, blank=True, related_name="fares"
    )
    amount = models.DecimalField(max_digits=7, decimal_places=2)
    reported_on = models.DateField()
    source = models.ForeignKey("core.DataSource", on_delete=models.PROTECT, related_name="+")
    # Set to null if the account is deleted; the fare stays.
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    review_status = models.CharField(max_length=10, choices=Review.choices, default=Review.PENDING)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_note = models.CharField(max_length=200, blank=True)
    external_ref = models.CharField(max_length=120, blank=True)  # repeatable imports

    class Meta:
        db_table = "taxi_fares"
        ordering = ["-reported_on", "-created_at"]
        indexes = [
            models.Index(fields=["review_status", "-reported_on"], name="taxi_fares_review_idx")
        ]

    def __str__(self):
        return f"{self.origin_place} → {self.destination_label}: R{self.amount}"
