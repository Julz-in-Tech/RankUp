from django.db import transaction

from apps.audit.services import record_action
from apps.safety.geo import coarse_point


@transaction.atomic
def save_safety_notice(notice, *, actor):
    """Create or update a safety notice. The location is always coarsened; every save is audited."""
    if notice.display_location is not None:
        notice.display_location = coarse_point(notice.display_location.y, notice.display_location.x)
    is_new = notice._state.adding
    notice.save()
    record_action(
        actor=actor,
        action="safety_notice.create" if is_new else "safety_notice.update",
        entity=notice,
        changes={"severity": notice.severity, "is_published": notice.is_published},
    )
    return notice
