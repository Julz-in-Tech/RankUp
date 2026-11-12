"""Writing pickup notices. The rules live here, so the admin and the import share them."""

from django.core.exceptions import ValidationError
from django.db import transaction

from apps.audit.services import record_action
from apps.core.models import DataSource
from apps.pickup_notices.models import PickupNotice

OFFICIAL_SOURCE_KINDS = {DataSource.Kind.OFFICIAL, DataSource.Kind.OPERATOR}


def check_notice_rules(notice):
    """Raise ValidationError if the notice breaks a rule from features/06."""
    if (
        notice.notice_type == PickupNotice.NoticeType.OFFICIAL_RESTRICTION
        and notice.source.kind not in OFFICIAL_SOURCE_KINDS
    ):
        # Never call something "official" on the word of a news story or a rumour.
        raise ValidationError("An official restriction needs an official or operator source.")
    if notice.notice_type == PickupNotice.NoticeType.TEMPORARY_DISRUPTION and not notice.expires_at:
        raise ValidationError("A temporary disruption needs an expiry date.")
    if notice.location is None and notice.place_id is None:
        raise ValidationError("A notice needs a place or a location.")


@transaction.atomic
def save_notice(notice, *, actor=None, services=None):
    """Create or update a notice. Staff edits are audited; imports pass actor=None."""
    if notice.location is None and notice.place_id is not None:
        notice.location = notice.place.location
    check_notice_rules(notice)
    is_new = notice._state.adding
    notice.save()
    if services is not None:
        notice.services.set(services)
    if actor is not None:
        record_action(
            actor=actor,
            action="pickup_notice.create" if is_new else "pickup_notice.update",
            entity=notice,
            changes={"notice_type": notice.notice_type, "is_published": notice.is_published},
        )
    return notice
