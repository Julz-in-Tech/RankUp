from django.contrib import admin

from apps.audit.models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    """Read-only: the log can be viewed, never edited or deleted."""

    list_display = ["created_at", "actor", "actor_role", "action", "entity_type", "entity_id"]
    list_filter = ["action", "entity_type"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
