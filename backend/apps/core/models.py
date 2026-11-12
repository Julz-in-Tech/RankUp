"""Building blocks shared by every module, plus the DataSource table."""

import uuid

from django.db import models


class UUIDModel(models.Model):
    """Random UUID primary key: IDs cannot be guessed or counted."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    class Meta:
        abstract = True


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class SoftDeleteModel(models.Model):
    """Rows are hidden instead of deleted, so moderation and audit history survive."""

    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        abstract = True


class DataSource(UUIDModel, TimeStampedModel):
    """Where a piece of transport information came from (see docs/features/12-…)."""

    class Kind(models.TextChoices):
        OFFICIAL = "official", "Official authority"
        OPERATOR = "operator", "Transport operator"
        OPENSTREETMAP = "openstreetmap", "OpenStreetMap"
        FIELD_SURVEY = "field_survey", "Field survey"
        COMMUNITY = "community", "Community report"
        RESEARCH = "research", "Published research"
        # Journalism (e.g. a Daily Maverick report). Never enough for an "official" label.
        NEWS = "news", "News report"
        DEV_FIXTURE = "dev_fixture", "Development test data"

    name = models.CharField(max_length=200)
    kind = models.CharField(max_length=20, choices=Kind.choices)
    url = models.URLField(blank=True)
    licence = models.CharField(max_length=200, blank=True)
    attribution_text = models.CharField(max_length=300, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "data_sources"
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.get_kind_display()})"
