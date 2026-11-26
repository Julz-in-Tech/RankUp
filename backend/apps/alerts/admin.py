from django.contrib import admin

from apps.alerts.models import CommunityAlert
from apps.alerts.services import hide_alert


@admin.register(CommunityAlert)
class CommunityAlertAdmin(admin.ModelAdmin):
    """Read-only list; moderators can only hide alerts (audited)."""

    list_display = [
        "created_at",
        "alert_type",
        "still_there_count",
        "gone_count",
        "expires_at",
        "hidden_at",
    ]
    list_filter = ["alert_type"]
    exclude = ["reporter_key"]
    actions = ["hide_selected"]

    @admin.action(description="Hide from the public map (false or abusive)")
    def hide_selected(self, request, queryset):
        for alert in queryset.filter(hidden_at__isnull=True):
            hide_alert(alert, actor=request.user, reason="Hidden by a moderator.")

    def get_readonly_fields(self, request, obj=None):
        return [f.name for f in CommunityAlert._meta.fields if f.name != "reporter_key"]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
