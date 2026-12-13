from django.conf import settings
from django.db import models
from django.utils import timezone


class CartItem(models.Model):
    """Prices are never stored here."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cart_items")
    book = models.ForeignKey("bookstore.Book", on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField()
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "cart_items"
        constraints = [
            models.UniqueConstraint(fields=["user", "book"], name="uq_cart_user_book"),
            models.CheckConstraint(condition=models.Q(quantity__gte=1), name="chk_cart_qty"),
        ]
