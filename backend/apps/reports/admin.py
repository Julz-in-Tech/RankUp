"""Moderation queue in the developer admin, until the admin dashboard (Phase 4) exists.

Reports are read-only here. Status changes happen only through the actions below,
which call services.transition_report, so the state machine and the audit log apply.
"""

from django.contrib import admin, messages
from django.core.exceptions import ValidationError

from apps.reports.models import Report, ReportEvent
from apps.reports.services import transition_report
from apps.reports.state_machine import TransitionNotAllowed


class ReportEventInline(admin.TabularInline):
    model = ReportEvent
    extra = 0
    can_delete = False
    readonly_fields = ["created_at", "actor", "from_status", "to_status", "note"]

    def has_add_permission(self, request, obj=None):
        return False


def _transition(to_status, note=""):
    def action(modeladmin, request, queryset):
        moved = 0
        for report in queryset:
            try:
                transition_report(report, actor=request.user, to_status=to_status, note=note)
                moved += 1
            except (TransitionNotAllowed, ValidationError) as exc:
                modeladmin.message_user(request, f"{report.id}: {exc}", level=messages.WARNING)
        modeladmin.message_user(request, f"{moved} report(s) moved to {to_status}.")

    action.__name__ = f"move_to_{to_status}"
    return action


@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = ["created_at", "report_type", "status", "target_type", "assigned_to"]
    list_filter = ["status", "report_type"]
    inlines = [ReportEventInline]
    actions = [
        admin.action(description="Start review")(_transition(Report.Status.IN_REVIEW)),
        admin.action(description="Accept")(
            _transition(Report.Status.ACCEPTED, "Accepted in admin.")
        ),
        admin.action(description="Reject (not enough information)")(
            _transition(Report.Status.REJECTED, "Not enough information to act on.")
        ),
    ]

    def get_readonly_fields(self, request, obj=None):
        return [f.name for f in Report._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
