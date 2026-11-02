from django.contrib import admin

from apps.places.models import PlaceAlias, TransportCategory, TransportPlace


class PlaceAliasInline(admin.TabularInline):
    model = PlaceAlias
    extra = 0


@admin.register(TransportPlace)
class TransportPlaceAdmin(admin.ModelAdmin):
    """Developer view only. Staff use the RankUp admin dashboard (Phase 4)."""

    list_display = ["name", "category", "area", "verification_status", "is_published"]
    list_filter = ["category", "verification_status", "is_published", "is_dev_fixture"]
    search_fields = ["name"]
    inlines = [PlaceAliasInline]


admin.site.register(TransportCategory)
