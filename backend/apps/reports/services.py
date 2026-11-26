"""Submitting and moderating reports. Every moderation step is audited."""

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.audit.services import record_action
from apps.reports.models import Report, ReportEvent
from apps.reports.state_machine import FINAL, check_transition

T = Report.ReportType

# Decision D8: only corrections of our own information may be sent without an account.
# Safety allegations need an account (less abuse, and moderators can follow up).
ANONYMOUS_ALLOWED = {T.WRONG_RANK_INFO, T.WRONG_ROUTE_INFO, T.WRONG_SIGNAL_INFO}


class EmailNotVerified(Exception):
    pass


def _target_exists(target_type, target_id):
    from apps.alerts.models import CommunityAlert
    from apps.pickup_notices.models import PickupNotice
    from apps.places.models import TransportPlace
    from apps.safety.models import SafetyNotice
    from apps.taxi_routes.models import TaxiRoute

    model = {
        Report.TargetType.PLACE: TransportPlace,
        Report.TargetType.ROUTE: TaxiRoute,
        Report.TargetType.PICKUP_NOTICE: PickupNotice,
        Report.TargetType.SAFETY_NOTICE: SafetyNotice,
        Report.TargetType.ALERT: CommunityAlert,
    }[target_type]
    return model.objects.filter(id=target_id).exists()


def submit_report(*, user, report_type, description, target_type="", target_id=None, location=None):
    signed_in = getattr(user, "is_authenticated", False)
    if not signed_in and report_type not in ANONYMOUS_ALLOWED:
        raise PermissionError("Please sign in to report this kind of problem.")
    if signed_in and report_type not in ANONYMOUS_ALLOWED and user.email_verified_at is None:
        # A confirmed email makes throw-away accounts for false accusations less useful.
        raise EmailNotVerified("Confirm your email address first: open the link we emailed you.")
    if bool(target_type) != bool(target_id):
        raise ValidationError("Send both target_type and target_id, or neither.")
    if target_type and not _target_exists(target_type, target_id):
        raise ValidationError("The item you are reporting was not found.")
    return Report.objects.create(
        reporter=user if signed_in else None,
        report_type=report_type,
        description=description,
        target_type=target_type,
        target_id=target_id,
        location=location,
    )


@transaction.atomic
def transition_report(report, *, actor, to_status, note="", duplicate_of=None):
    """Move a report to a new status. Writes a report_events row AND an audit_log row."""
    report = Report.objects.select_for_update().get(pk=report.pk)
    from_status = report.status
    check_transition(from_status, to_status)
    if to_status == Report.Status.DUPLICATE:
        if duplicate_of is None or duplicate_of.pk == report.pk:
            raise ValidationError("A duplicate must point to a different, original report.")
        report.duplicate_of = duplicate_of
    if to_status == Report.Status.REJECTED and not note.strip():
        raise ValidationError("Give a reason when rejecting a report.")

    report.status = to_status
    if to_status == Report.Status.IN_REVIEW and report.assigned_to_id is None:
        report.assigned_to = actor
    if to_status in FINAL:
        report.resolved_at = timezone.now()
        report.resolution_note = note
    report.save()

    ReportEvent.objects.create(
        report=report, actor=actor, from_status=from_status, to_status=to_status, note=note
    )
    record_action(
        actor=actor,
        action=f"report.{to_status}",
        entity=report,
        changes={"from_status": from_status, "to_status": to_status},
    )
    return report
