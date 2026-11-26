"""E-hailing pickup information (docs/features/06-ehailing-pickup-info.md)."""

from django.contrib.gis.db import models as gis_models
from django.db import models

from apps.core.models import SoftDeleteModel, TimeStampedModel, UUIDModel
from apps.core.verification import VerifiedContent


class EhailingService(UUIDModel):
    code = models.CharField(max_length=20, unique=True)  # uber, bolt, indrive, other
    name = models.CharField(max_length=60)

    class Meta:
        db_table = "ehailing_services"
        ordering = ["name"]

    def __str__(self):
        return self.name


class PickupNotice(UUIDModel, TimeStampedModel, SoftDeleteModel, VerifiedContent):
    class NoticeType(models.TextChoices):
        # The label is the exact badge text passengers see.
        OFFICIAL_RESTRICTION = "official_restriction", "Official restriction"
        VERIFIED_ACCESS_RULE = "verified_access_rule", "Access rule (verified)"
        TEMPORARY_DISRUPTION = "temporary_disruption", "Temporary disruption"
        REPORTED_DISPUTE = "reported_dispute", "Reported issue – check before you go"
        UNVERIFIED_REPORT = "unverified_report", "Unconfirmed report"

    notice_type = models.CharField(max_length=30, choices=NoticeType.choices)
    title = models.CharField(max_length=140)
    description = models.TextField()
    # A safer place to meet the driver, only if the source names one.
    alternative_pickup = models.CharField(max_length=200, blank=True)
    place = models.ForeignKey(
        "places.TransportPlace", on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )
    area = models.ForeignKey(
        "geo.Area", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    # Copied from the place when not given (services.py), so map searches use one column.
    location = gis_models.PointField(geography=True, srid=4326, null=True, blank=True)
    services = models.ManyToManyField(
        EhailingService, blank=True, db_table="pickup_notice_services"
    )
    reported_at = models.DateTimeField()
    expires_at = models.DateTimeField(null=True, blank=True)
    external_ref = models.CharField(max_length=100, blank=True)  # for repeatable imports

    class Meta:
        db_table = "pickup_notices"
        ordering = ["-reported_at"]

    def __str__(self):
        return self.title

    def clean(self):
        # Forms (e.g. the developer admin) check the same rules as services.save_notice.
        from apps.pickup_notices.services import check_notice_rules

        if self.location is None and self.place_id is not None:
            self.location = self.place.location
        if self.source_id:
            check_notice_rules(self)
