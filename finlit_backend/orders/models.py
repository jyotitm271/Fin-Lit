from django.conf import settings
from django.db import models
from django.utils import timezone

DELIVERY_FLOW = ["Processing", "Shipped", "Out for Delivery", "Delivered"]
ORDER_STATUSES = DELIVERY_FLOW + ["Cancelled"]


class Order(models.Model):
    order_id = models.CharField(max_length=30, unique=True)  # FL-20261122-K4P9X
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders")
    customer_name = models.CharField(max_length=100)  # snapshot at purchase time
    customer_email = models.CharField(max_length=150)
    delivery_name = models.CharField(max_length=100)
    delivery_phone = models.CharField(max_length=25)
    delivery_address = models.CharField(max_length=255)
    delivery_city = models.CharField(max_length=80)
    delivery_notes = models.CharField(max_length=500, null=True, blank=True)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    delivery_charge = models.DecimalField(max_digits=10, decimal_places=2)
    total = models.DecimalField(max_digits=10, decimal_places=2)
    order_status = models.CharField(max_length=20, default="Processing", db_index=True)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "orders"
        indexes = [models.Index(fields=["user", "created_at"], name="idx_orders_user_created")]
        constraints = [models.CheckConstraint(condition=models.Q(order_status__in=ORDER_STATUSES), name="chk_order_status")]


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    book = models.ForeignKey("bookstore.Book", null=True, blank=True, on_delete=models.SET_NULL)
    book_name = models.CharField(max_length=200)
    author = models.CharField(max_length=120)
    genre = models.CharField(max_length=60)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField()
    line_total = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        db_table = "order_items"
        constraints = [models.CheckConstraint(condition=models.Q(quantity__gte=1), name="chk_items_qty")]


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="history")
    status = models.CharField(max_length=30)
    note = models.CharField(max_length=255, null=True, blank=True)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "order_status_history"
