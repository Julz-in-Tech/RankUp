"""Live community alerts, like on Waze (docs/features/17-live-alerts.md, decision D21).

Passengers tap "a taxi strike is happening here" and everyone nearby sees it at
once, labelled "Reported by the community – not confirmed". To keep this safe:
- only a fixed list of event types (no free text, so nobody can be named or accused);
- the location is rounded to a ~200 m grid before it is saved;
- every alert expires by itself; "still there" votes extend it, "gone" votes end it;
- no IP address is stored: votes use a key that changes every day (see services.py);
- moderators can hide any alert (audited).
"""

from datetime import timedelta

from django.contrib.gis.db import models as gis_models
from django.db import models

from apps.core.models import TimeStampedModel, UUIDModel


class AlertType(models.TextChoices):
    # The label is what passengers see.
    TAXI_STRIKE = "taxi_strike", "Taxi strike or shutdown"
    PROTEST = "protest", "Protest or blockade"
    ROAD_CLOSED = "road_closed", "Road closed"
    RANK_CLOSED = "rank_closed", "Taxi rank closed"
    NO_TAXIS = "no_taxis", "Long wait – few or no taxis"
    CRASH = "crash", "Crash"
    FLOODING = "flooding", "Flooding"
    # Added 2026-11-26 on the owner's request (D21 updated). "Unsafe here" is a live,
    # expiring alert about right now, never a permanent "high-crime area" label.
    POLICE = "police", "Police or roadblock ahead"
    UNSAFE = "unsafe", "Unsafe here – be alert"
    HEAVY_TRAFFIC = "heavy_traffic", "Heavy traffic"


# How long an alert stays up after the last person said it's still happening.
LIFETIME = {
    AlertType.TAXI_STRIKE: timedelta(hours=6),
    AlertType.PROTEST: timedelta(hours=4),
    AlertType.ROAD_CLOSED: timedelta(hours=4),
    AlertType.RANK_CLOSED: timedelta(hours=4),
    AlertType.NO_TAXIS: timedelta(hours=1),
    AlertType.CRASH: timedelta(hours=2),
    AlertType.FLOODING: timedelta(hours=3),
    # Roadblocks move and traffic clears quickly, so these end soonest.
    AlertType.POLICE: timedelta(hours=1),
    AlertType.UNSAFE: timedelta(hours=2),
    AlertType.HEAVY_TRAFFIC: timedelta(hours=1),
}
# No alert lives longer than this, however many votes it gets. Longer events
# (e.g. a week-long strike) belong in a moderated safety notice.
MAX_LIFETIME = timedelta(hours=24)


class CommunityAlert(UUIDModel, TimeStampedModel):
    alert_type = models.CharField(max_length=20, choices=AlertType.choices)
    # Already rounded to the ~200 m grid: the exact spot is never stored.
    location = gis_models.PointField(geography=True, srid=4326)
    expires_at = models.DateTimeField()
    last_confirmed_at = models.DateTimeField()
    still_there_count = models.PositiveIntegerField(default=1)  # the reporter counts as one
    gone_count = models.PositiveIntegerField(default=0)
    # Daily-rotating, one-way key of whoever reported it (to stop self-voting). Not an IP.
    reporter_key = models.CharField(max_length=64)
    hidden_at = models.DateTimeField(null=True, blank=True)
    hidden_reason = models.CharField(max_length=200, blank=True)

    class Meta:
        db_table = "community_alerts"
        ordering = ["-last_confirmed_at"]
        indexes = [models.Index(fields=["expires_at"], name="alerts_expires_idx")]

    def __str__(self):
        return f"{self.get_alert_type_display()} ({self.created_at:%Y-%m-%d %H:%M})"


class AlertVote(UUIDModel):
    class Vote(models.TextChoices):
        STILL_THERE = "still_there", "Still there"
        GONE = "gone", "Gone"

    alert = models.ForeignKey(CommunityAlert, on_delete=models.CASCADE, related_name="votes")
    voter_key = models.CharField(max_length=64)
    vote = models.CharField(max_length=12, choices=Vote.choices)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "community_alert_votes"
        constraints = [
            models.UniqueConstraint(
                fields=["alert", "voter_key"], name="one_vote_per_person_per_alert"
            )
        ]
