"""Private reports and their moderation history (docs/features/08-reports-moderation.md).

A report is NEVER shown publicly. Moderators read it and may then fix data or
publish a notice, which is a separate, audited action.
"""

from django.conf import settings
from django.contrib.gis.db import models as gis_models
from django.db import models

from apps.core.models import TimeStampedModel, UUIDModel


class Report(UUIDModel, TimeStampedModel):
    class ReportType(models.TextChoices):
        WRONG_RANK_INFO = "wrong_rank_info", "Wrong taxi rank information"
        WRONG_ROUTE_INFO = "wrong_route_info", "Wrong route information"
        WRONG_SIGNAL_INFO = "wrong_signal_info", "Wrong hand-signal information"
        PICKUP_DISPUTE = "pickup_dispute", "E-hailing pickup problem"
        UNSAFE_LOCATION = "unsafe_location", "Unsafe location"
        SUSPICIOUS_ACTIVITY = "suspicious_activity", "Suspicious activity"
        HARASSMENT = "harassment", "Harassment"
        OTHER = "other", "Something else"

    class TargetType(models.TextChoices):
        PLACE = "place", "Place"
        ROUTE = "route", "Route"
        PICKUP_NOTICE = "pickup_notice", "Pickup notice"
        SAFETY_NOTICE = "safety_notice", "Safety notice"
        ALERT = "alert", "Live alert"

    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        IN_REVIEW = "in_review", "In review"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        DUPLICATE = "duplicate", "Duplicate"

    # Set to null when the account is deleted, so the report stays but the link to the person goes.
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reports",
    )
    report_type = models.CharField(max_length=30, choices=ReportType.choices)
    target_type = models.CharField(max_length=20, choices=TargetType.choices, blank=True)
    target_id = models.UUIDField(null=True, blank=True)
    # Plain text, always rendered as text (never as HTML).
    description = models.TextField()
    # The exact spot, visible to moderators only.
    location = gis_models.PointField(geography=True, srid=4326, null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SUBMITTED)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    duplicate_of = models.ForeignKey("self", on_delete=models.SET_NULL, null=True, blank=True)
    resolution_note = models.TextField(blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "reports"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.get_report_type_display()} ({self.get_status_display()})"


class ReportEvent(UUIDModel):
    """One row per status change: the moderation history."""

    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name="events")
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+"
    )
    from_status = models.CharField(max_length=20)
    to_status = models.CharField(max_length=20)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "report_events"
        ordering = ["created_at"]
