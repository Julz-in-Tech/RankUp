"""Transport places: taxi ranks, stops, stations… (docs/features/02 and 03)."""

from django.contrib.gis.db import models as gis_models
from django.contrib.postgres.indexes import GinIndex
from django.db import models

from apps.core.models import SoftDeleteModel, TimeStampedModel, UUIDModel
from apps.core.verification import VerifiedContent


class TransportCategory(UUIDModel):
    """Reference list of transport types. Seeded by migration 0002."""

    code = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=100)
    icon_key = models.CharField(max_length=40)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "transport_categories"
        ordering = ["sort_order", "name"]
        verbose_name_plural = "transport categories"

    def __str__(self):
        return self.name


class TransportPlace(UUIDModel, TimeStampedModel, SoftDeleteModel, VerifiedContent):
    class Status(models.TextChoices):
        ACTIVE = "active", "Open"
        TEMPORARILY_CLOSED = "temporarily_closed", "Temporarily closed"
        CLOSED = "closed", "Closed"

    category = models.ForeignKey(TransportCategory, on_delete=models.PROTECT, related_name="places")
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    address_text = models.CharField(max_length=300, blank=True)
    area = models.ForeignKey(
        "geo.Area", on_delete=models.SET_NULL, null=True, blank=True, related_name="places"
    )
    # Spatial index is created automatically for geometry fields.
    # Empty only for a place we know exists but haven't mapped yet ("placeholder"):
    # it can be found by name, but never appears on the map or in nearby results.
    location = gis_models.PointField(geography=True, srid=4326, null=True, blank=True)
    # Shown to passengers ONLY when the place is verified or official.
    operating_hours = models.JSONField(null=True, blank=True)
    contact_phone = models.CharField(max_length=30, blank=True)
    website = models.URLField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    external_ref = models.CharField(max_length=100, blank=True)  # e.g. an OpenStreetMap id

    class Meta:
        db_table = "transport_places"
        ordering = ["name"]
        indexes = [
            GinIndex(fields=["name"], name="transport_places_name_trgm", opclasses=["gin_trgm_ops"])
        ]

    def __str__(self):
        return self.name


class PlaceAlias(UUIDModel):
    """Other names people use for a place, e.g. "Bara" for Baragwanath."""

    place = models.ForeignKey(TransportPlace, on_delete=models.CASCADE, related_name="aliases")
    alias = models.CharField(max_length=100)

    class Meta:
        db_table = "place_aliases"
        indexes = [
            GinIndex(fields=["alias"], name="place_aliases_alias_trgm", opclasses=["gin_trgm_ops"])
        ]

    def __str__(self):
        return f"{self.alias} → {self.place}"
