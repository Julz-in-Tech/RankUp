from django.contrib import admin

from apps.fares.models import Fare, FareTable


class FareInline(admin.TabularInline):
    model = Fare
    extra = 0


@admin.register(FareTable)
class FareTableAdmin(admin.ModelAdmin):
    list_display = ["operator", "product", "effective_from", "is_published"]
    inlines = [FareInline]
