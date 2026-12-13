
from django.contrib import admin
from .models import CatalogueRecord


@admin.register(CatalogueRecord)
class CatalogueRecordAdmin(admin.ModelAdmin):

    list_display = (
        "knowladge_catalogue_id",
        "timestamp",
        "remarks",
    )

    search_fields = (
        "remarks",
    )

    list_filter = (
        "timestamp",
    )

    readonly_fields = (
        "knowladge_catalogue_id",
        "knowladge_catalogue",
        "knowladge_details",
        "timestamp",
        "remarks",
        "reserved",
    )

    ordering = ("-timestamp",)

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
