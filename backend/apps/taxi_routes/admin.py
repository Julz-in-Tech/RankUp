from django.contrib import admin

from apps.taxi_routes.models import TaxiRoute


@admin.register(TaxiRoute)
class TaxiRouteAdmin(admin.ModelAdmin):
    list_display = ["origin_place", "destination_label", "verification_status", "is_published"]
    list_filter = ["verification_status", "is_published"]
    search_fields = ["destination_label", "origin_place__name"]
    raw_id_fields = ["origin_place", "destination_area"]
