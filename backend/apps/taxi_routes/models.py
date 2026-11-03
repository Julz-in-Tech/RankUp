"""Taxi routes: which rank has taxis to which destination (docs/features/04-taxi-routes.md).

First slice only: a route from a rank to a destination, with the verification
block. Operators, variations and stops (docs/database.md) come with the full
route finder.
"""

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
