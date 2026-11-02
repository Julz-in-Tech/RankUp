"""Named areas (suburbs, townships, landmarks…) used for search and autocomplete.

See docs/features/11-search-and-geocoding.md.
"""

from django.contrib.gis.db import models as gis_models
from django.contrib.postgres.indexes import GinIndex
from django.db import models

from apps.core.models import TimeStampedModel, UUIDModel


class Area(UUIDModel, TimeStampedModel):
    class Kind(models.TextChoices):
        SUBURB = "suburb", "Suburb"
        TOWNSHIP = "township", "Township"
        CBD = "cbd", "City centre"
        LANDMARK = "landmark", "Landmark"
        SHOPPING_CENTRE = "shopping_centre", "Shopping centre"
        MUNICIPALITY = "municipality", "Municipality"

    name = models.CharField(max_length=150)
    kind = models.CharField(max_length=20, choices=Kind.choices)
    municipality = models.CharField(max_length=150, blank=True)
    province = models.CharField(max_length=100, blank=True)
    # geography=True: distances are in metres on the real (curved) earth.
    centroid = gis_models.PointField(geography=True, srid=4326)
    boundary = gis_models.MultiPolygonField(geography=True, srid=4326, null=True, blank=True)
    source = models.ForeignKey("core.DataSource", on_delete=models.PROTECT, related_name="+")

    class Meta:
        db_table = "areas"
        ordering = ["name"]
        indexes = [GinIndex(fields=["name"], name="areas_name_trgm", opclasses=["gin_trgm_ops"])]

    def __str__(self):
        return self.name


class AreaAlias(UUIDModel):
    """Other names people use, e.g. "Jozi" or "Town" for Johannesburg CBD."""

    area = models.ForeignKey(Area, on_delete=models.CASCADE, related_name="aliases")
    alias = models.CharField(max_length=100)

    class Meta:
        db_table = "area_aliases"
        indexes = [
            GinIndex(fields=["alias"], name="area_aliases_alias_trgm", opclasses=["gin_trgm_ops"])
        ]

    def __str__(self):
        return f"{self.alias} → {self.area}"
