"""The verification block shared by all transport content.

Places, routes, signal guides and notices all inherit VerifiedContent, so every
record can answer: where did this come from, has someone checked it, and when?
See docs/database.md section 2.
"""

from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class VerificationStatus(models.TextChoices):
    # The label is the exact wording passengers see.
    OFFICIAL = "official", "Official information"
    VERIFIED = "verified", "Verified by RankUp"
    SOURCE_IMPORTED = "source_imported", "Public map data – not yet verified"
    COMMUNITY_REPORTED = "community_reported", "Reported by the community – not confirmed"
    UNVERIFIED = "unverified", "Not yet verified"
    OUTDATED = "outdated", "Information needs review"


def is_stale(last_verified_at, now=None):
    """True when information was never verified, or was verified too long ago."""
    if last_verified_at is None:
        return True
    now = now or timezone.now()
    return now - last_verified_at > timedelta(days=settings.VERIFICATION_STALE_AFTER_DAYS)


class VerifiedContent(models.Model):
    verification_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.UNVERIFIED,
    )
    source = models.ForeignKey("core.DataSource", on_delete=models.PROTECT, related_name="+")
    last_verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    is_published = models.BooleanField(default=False)
    # Fake development data. Production refuses to start while any exists.
    is_dev_fixture = models.BooleanField(default=False)

    class Meta:
        abstract = True

    @property
    def is_stale(self):
        return is_stale(self.last_verified_at)
