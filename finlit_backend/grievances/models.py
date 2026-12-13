from django.conf import settings
from django.db import models
from django.utils import timezone

CATEGORIES = ["Order", "Payment", "Delivery", "Book Quality", "Account", "Other"]
STATUSES = ["Pending", "In Progress", "Resolved"]


class Grievance(models.Model):
    grievance_id = models.CharField(max_length=30, unique=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="grievances")
    order = models.ForeignKey("orders.Order", null=True, blank=True, on_delete=models.SET_NULL)
    category = models.CharField(max_length=40)
    subject = models.CharField(max_length=150)
    message = models.TextField()
    status = models.CharField(max_length=15, default="Pending", db_index=True)
    admin_response = models.TextField(null=True, blank=True)
    responded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                     related_name="+", db_column="responded_by")
    responded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "grievances"
        indexes = [models.Index(fields=["user", "created_at"], name="idx_grievances_user")]
        constraints = [models.CheckConstraint(condition=models.Q(status__in=STATUSES), name="chk_grievance_status")]
