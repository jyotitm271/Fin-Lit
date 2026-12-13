
from django.contrib import admin
from .models import Payment, Receipt


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):

    list_display = (
        "reference",
        "order",
        "user",
        "amount",
        "method",
        "status",
        "transaction_id",
        "submitted_at",
        "verified_by",
        "created_at",
    )

    list_filter = (
        "status",
        "method",
        "created_at",
    )

    search_fields = (
        "reference",
        "transaction_id",
        "order__order_id",
        "user__email",
    )

    readonly_fields = (
        "reference",
        "order",
        "user",
        "amount",
        "method",
        "transaction_id",
        "payer_note",
        "submitted_at",
        "created_at",
        "updated_at",
    )

    fieldsets = (
        ("Payment Information", {
            "fields": (
                "reference",
                "order",
                "user",
                "amount",
                "method",
                "status",
            )
        }),
        ("Transaction Details", {
            "fields": (
                "transaction_id",
                "payer_note",
                "submitted_at",
            )
        }),
        ("Payment Verification", {
            "fields": (
                "amount_received",
                "verified_by",
                "verified_at",
                "admin_note",
            )
        }),
        ("Timestamps", {
            "fields": (
                "created_at",
                "updated_at",
            )
        }),
    )

    ordering = ("-created_at",)


@admin.register(Receipt)
class ReceiptAdmin(admin.ModelAdmin):

    list_display = (
        "receipt_number",
        "order",
        "payment",
        "issued_at",
    )

    search_fields = (
        "receipt_number",
        "order__order_id",
        "payment__reference",
    )

    list_filter = (
        "issued_at",
    )

    readonly_fields = (
        "receipt_number",
        "order",
        "payment",
        "issued_at",
    )

    ordering = ("-issued_at",)
