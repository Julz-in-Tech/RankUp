"""Reporting, confirming and hiding live alerts (features/17, decision D21)."""

import hashlib
import hmac

from django.conf import settings
from django.contrib.gis.measure import D
from django.db import transaction
from django.utils import timezone
from rest_framework.throttling import BaseThrottle

from apps.alerts.models import LIFETIME, MAX_LIFETIME, AlertVote, CommunityAlert
from apps.audit.services import record_action
from apps.safety.geo import coarse_point

# A second report of the same thing this close by counts as a "still there" vote.
MERGE_DISTANCE_M = 500
# The alert disappears once this many people say it's gone
# (and they outnumber the "still there" votes).
GONE_VOTES_TO_CLOSE = 2


def person_key(request, *, now=None):
    """A key that identifies a sender for ONE day only, so they can't vote twice.

    HMAC(secret, ip + date): the same phone gets the same key today and a
    different one tomorrow, and the IP cannot be worked out from it. The IP
    itself is never stored.
    """
    now = now or timezone.now()
    ident = BaseThrottle().get_ident(request)  # respects DJANGO_NUM_PROXIES
    message = f"{ident}|{now.date().isoformat()}".encode()
    return hmac.new(settings.SECRET_KEY.encode(), message, hashlib.sha256).hexdigest()


def active_alerts():
    return CommunityAlert.objects.filter(hidden_at__isnull=True, expires_at__gt=timezone.now())


def _extend(alert, now):
    """Someone confirmed it: keep it up for another full lifetime, never past the 24 h cap."""
    alert.expires_at = min(now + LIFETIME[alert.alert_type], alert.created_at + MAX_LIFETIME)
    alert.last_confirmed_at = now


@transaction.atomic
def report_alert(*, alert_type, lat, lng, key):
    """Create an alert, or confirm an existing one of the same type close by.

    Returns (alert, created).
    """
    now = timezone.now()
    point = coarse_point(lat, lng)
    existing = (
        active_alerts()
        .select_for_update()
        .filter(alert_type=alert_type, location__dwithin=(point, D(m=MERGE_DISTANCE_M)))
        .order_by("-last_confirmed_at")
        .first()
    )
    if existing:
        return vote_on_alert(existing, vote=AlertVote.Vote.STILL_THERE, key=key), False

    alert = CommunityAlert(
        alert_type=alert_type,
        location=point,
        last_confirmed_at=now,
        expires_at=now + LIFETIME[alert_type],
        reporter_key=key,
    )
    alert.save()
    return alert, True


@transaction.atomic
def vote_on_alert(alert, *, vote, key):
    """One vote per person per alert; a person may change their mind."""
    now = timezone.now()
    alert = CommunityAlert.objects.select_for_update().get(pk=alert.pk)
    if key == alert.reporter_key:
        # The reporter already counts as "still there". They may still say it's gone.
        if vote == AlertVote.Vote.STILL_THERE:
            _extend(alert, now)
            alert.save()
            return alert

    previous = AlertVote.objects.filter(alert=alert, voter_key=key).first()
    if previous and previous.vote == vote:
        return alert  # same vote again: nothing changes
    if previous:
        _change_count(alert, previous.vote, -1)
        previous.vote = vote
        previous.save(update_fields=["vote"])
    else:
        AlertVote.objects.create(alert=alert, voter_key=key, vote=vote)
    _change_count(alert, vote, +1)

    if vote == AlertVote.Vote.STILL_THERE:
        _extend(alert, now)
    elif alert.gone_count >= GONE_VOTES_TO_CLOSE and alert.gone_count > alert.still_there_count:
        alert.expires_at = now  # enough people say it's over: it disappears now
    alert.save()
    return alert


def _change_count(alert, vote, delta):
    if vote == AlertVote.Vote.STILL_THERE:
        alert.still_there_count = max(0, alert.still_there_count + delta)
    else:
        alert.gone_count = max(0, alert.gone_count + delta)


@transaction.atomic
def hide_alert(alert, *, actor, reason):
    """Moderator removes an alert (e.g. false or abusive). Audited."""
    alert.hidden_at = timezone.now()
    alert.hidden_reason = reason
    alert.save(update_fields=["hidden_at", "hidden_reason", "updated_at"])
    record_action(actor=actor, action="alert.hide", entity=alert, changes={"reason": reason})
    return alert
