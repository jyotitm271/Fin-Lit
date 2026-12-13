from django.conf import settings
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone


class Payment(models.Model):
    class Status(models.TextChoices):
        PENDING = "Pending"
        PAID = "Paid"
        FAILED = "Failed"

    reference = models.CharField(max_length=40, unique=True)
    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="payment")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="payments")
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    method = models.CharField(max_length=30, default="QR Payment")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True)
    transaction_id = models.CharField(max_length=100, null=True, blank=True)
    payer_note = models.CharField(max_length=255, null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    amount_received = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    verified_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                    related_name="+", db_column="verified_by")
    verified_at = models.DateTimeField(null=True, blank=True)
    admin_note = models.CharField(max_length=255, null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "payments"
        constraints = [
            # one bank transaction cannot pay two orders (case-insensitive, as in MySQL)
            models.UniqueConstraint(Lower("transaction_id"), name="uq_payments_txn"),
            models.CheckConstraint(condition=models.Q(status__in=["Pending", "Paid", "Failed"]), name="chk_payment_status"),
        ]


class Receipt(models.Model):
    receipt_number = models.CharField(max_length=40, unique=True)
    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="receipt")
    payment = models.OneToOneField(Payment, on_delete=models.CASCADE, related_name="receipt")
    issued_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "receipts"
