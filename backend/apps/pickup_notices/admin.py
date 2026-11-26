from django.contrib import admin

from apps.pickup_notices.models import EhailingService, PickupNotice
from apps.pickup_notices.services import save_notice


@admin.register(EhailingService)
class EhailingServiceAdmin(admin.ModelAdmin):
    list_display = ["name", "code"]


@admin.register(PickupNotice)
class PickupNoticeAdmin(admin.ModelAdmin):
    """Developer admin (dev only). The form runs PickupNotice.clean() (the notice rules)
    and saves go through services.py, so every edit is audited."""

    list_display = ["title", "notice_type", "verification_status", "is_published", "reported_at"]
    list_filter = ["notice_type", "verification_status", "is_published"]
    search_fields = ["title", "description"]
    raw_id_fields = ["place", "area", "source", "verified_by"]
    filter_horizontal = ["services"]

    def save_model(self, request, obj, form, change):
        save_notice(obj, actor=request.user)
