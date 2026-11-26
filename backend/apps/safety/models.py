"""Safety notices and emergency contacts (docs/features/07-safety-centre.md)."""

from django.contrib.gis.db import models as gis_models
from django.db import models

from apps.core.models import SoftDeleteModel, TimeStampedModel, UUIDModel
from apps.core.verification import VerifiedContent


class SafetyNotice(UUIDModel, TimeStampedModel, SoftDeleteModel, VerifiedContent):
    """A moderated notice. Written neutrally; never names or accuses anyone."""

    class NoticeType(models.TextChoices):
        SAFETY_NOTICE = "safety_notice", "Safety notice"
        UNSAFE_PICKUP = "unsafe_pickup", "Unsafe pickup point"
        DISRUPTION = "disruption", "Disruption"
        GUIDANCE = "guidance", "Guidance"

    class Severity(models.TextChoices):
        INFO = "info", "Info"
        CAUTION = "caution", "Caution"
        WARNING = "warning", "Warning"

    notice_type = models.CharField(max_length=20, choices=NoticeType.choices)
    severity = models.CharField(max_length=10, choices=Severity.choices, default=Severity.INFO)
    title = models.CharField(max_length=140)
    body = models.TextField()
    area = models.ForeignKey(
        "geo.Area", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    # Coarsened by services.py before saving: never an exact spot (features/07).
    display_location = gis_models.PointField(geography=True, srid=4326, null=True, blank=True)
    valid_from = models.DateTimeField()
    valid_until = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "safety_notices"
        ordering = ["-valid_from"]

    def __str__(self):
        return self.title


class EmergencyContact(UUIDModel, TimeStampedModel):
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20)
    description = models.CharField(max_length=300, blank=True)
    region = models.CharField(max_length=100, default="South Africa")
    sort_order = models.PositiveSmallIntegerField(default=0)
    source = models.ForeignKey("core.DataSource", on_delete=models.PROTECT, related_name="+")
    last_verified_at = models.DateTimeField()

    class Meta:
        db_table = "emergency_contacts"
        ordering = ["sort_order", "name"]

    def __str__(self):
        return f"{self.name} ({self.phone})"
