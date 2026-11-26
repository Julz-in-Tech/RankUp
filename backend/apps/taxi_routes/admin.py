from django.contrib import admin

from apps.taxi_routes.models import TaxiFare, TaxiRoute


@admin.register(TaxiRoute)
class TaxiRouteAdmin(admin.ModelAdmin):
    list_display = ["origin_place", "destination_label", "verification_status", "is_published"]
    list_filter = ["verification_status", "is_published"]
    search_fields = ["destination_label", "origin_place__name"]
    raw_id_fields = ["origin_place", "destination_area"]


@admin.register(TaxiFare)
class TaxiFareAdmin(admin.ModelAdmin):
    """Read-only here: reviews go through the moderation dashboard (audited)."""

    list_display = ["origin_place", "destination_label", "amount", "reported_on", "review_status"]
    list_filter = ["review_status"]

    def has_change_permission(self, request, obj=None):
        return False
