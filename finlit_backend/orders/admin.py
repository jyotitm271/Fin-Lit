
from django.contrib import admin
from .models import Order, OrderItem, OrderStatusHistory


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = (
        "book_name",
        "author",
        "genre",
        "price",
        "quantity",
        "line_total",
    )


class OrderStatusHistoryInline(admin.TabularInline):
    model = OrderStatusHistory
    extra = 0
    readonly_fields = ("created_at",)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):

    list_display = (
        "order_id",
        "customer_name",
        "customer_email",
        "user",
        "total",
        "order_status",
        "created_at",
    )

    list_filter = (
        "order_status",
        "created_at",
    )

    search_fields = (
        "order_id",
        "customer_name",
        "customer_email",
        "delivery_phone",
        "user__email",
    )

    readonly_fields = (
        "order_id",
        "user",
        "customer_name",
        "customer_email",
        "subtotal",
        "delivery_charge",
        "total",
        "created_at",
        "updated_at",
    )

    ordering = ("-created_at",)

    inlines = [
        OrderItemInline,
        OrderStatusHistoryInline,
    ]


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "order",
        "book_name",
        "author",
        "price",
        "quantity",
        "line_total",
    )

    search_fields = (
        "book_name",
        "author",
        "order__order_id",
    )

    list_filter = ("genre",)


@admin.register(OrderStatusHistory)
class OrderStatusHistoryAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "order",
        "status",
        "changed_by",
        "created_at",
    )

    list_filter = (
        "status",
        "created_at",
    )

    search_fields = (
        "order__order_id",
        "note",
    )

    readonly_fields = ("created_at",)
