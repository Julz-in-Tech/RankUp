from django.contrib import admin

from apps.geo.models import Area, AreaAlias


class AreaAliasInline(admin.TabularInline):
    model = AreaAlias
    extra = 0


@admin.register(Area)
class AreaAdmin(admin.ModelAdmin):
    """Developer view only (Django admin is not routed in production)."""

    list_display = ["name", "kind", "municipality", "source"]
    list_filter = ["kind"]
    search_fields = ["name"]
    inlines = [AreaAliasInline]
