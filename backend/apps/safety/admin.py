from django.contrib import admin

from apps.audit.services import record_action
from apps.safety.models import EmergencyContact, SafetyNotice
from apps.safety.services import save_safety_notice


@admin.register(SafetyNotice)
class SafetyNoticeAdmin(admin.ModelAdmin):
    """Developer admin (dev only).

    Saves go through services.py: the location is coarsened and the edit audited.
    """

    list_display = ["title", "severity", "notice_type", "is_published", "valid_from", "valid_until"]
    list_filter = ["severity", "notice_type", "is_published"]
    raw_id_fields = ["area", "source", "verified_by"]

    def save_model(self, request, obj, form, change):
        save_safety_notice(obj, actor=request.user)


@admin.register(EmergencyContact)
class EmergencyContactAdmin(admin.ModelAdmin):
    list_display = ["name", "phone", "region", "sort_order", "last_verified_at"]
    raw_id_fields = ["source"]

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        record_action(
            actor=request.user,
            action="emergency_contact.update" if change else "emergency_contact.create",
            entity=obj,
            changes={"phone": obj.phone},
        )
