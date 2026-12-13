
from django.contrib import admin
from .models import User


@admin.register(User)
class CustomUserAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "name",
        "email",
        "role",
        "is_staff",
        "is_active",
        "created_at",
    )

    list_filter = (
        "role",
        "is_staff",
        "is_active",
    )

    search_fields = (
        "name",
        "email",
        "phone",
    )

    ordering = ("-created_at",)

    readonly_fields = (
        "created_at",
        "last_login",
        "failed_login_attempts",
        "locked_until",
    )

    fieldsets = (
        ("Account Information", {
            "fields": (
                "name",
                "email",
                "phone",
                "password",
            )
        }),
        ("Role and Administration Access", {
            "fields": (
                "role",
                "is_active",
                "is_staff",
                "is_superuser",
            )
        }),
        ("Security Information", {
            "fields": (
                "failed_login_attempts",
                "locked_until",
                "last_login",
                "created_at",
            )
        }),
    )
