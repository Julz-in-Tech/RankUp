from django.contrib import admin

from apps.accounts.models import User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    """Developer view only (Django admin is not routed in production)."""

    list_display = ["email", "role", "is_active", "created_at"]
    list_filter = ["role", "is_active"]
    search_fields = ["email"]
    exclude = ["password"]
    readonly_fields = ["last_login", "created_at", "updated_at"]
