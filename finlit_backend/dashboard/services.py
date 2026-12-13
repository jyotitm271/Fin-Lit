from django.conf import settings
from django.db.models import Count, DecimalField, Max, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce

from accounts.models import User
from bookstore.models import Book
from core.utils import iso, num
from orders.models import ORDER_STATUSES, Order
from payments.models import Payment


def order_status_counts():
    counts = dict.fromkeys(ORDER_STATUSES, 0)
    for row in Order.objects.values("order_status").annotate(n=Count("id")):
        counts[row["order_status"]] = row["n"]
    return counts


def revenue():
    """Only payments an administrator has verified."""
    return Payment.objects.filter(status="Paid").aggregate(n=Count("id"), total=Sum("amount"))


def pending_payments():
    return Payment.objects.filter(status="Pending").exclude(order__order_status="Cancelled").count()


def totals():
    return {"books": Book.objects.count(), "orders": Order.objects.count(),
            "customers": User.objects.filter(role="customer").count(), "revenue": num(revenue()["total"])}


def dashboard():
    threshold = settings.STORE["low_stock_threshold"]
    low = Book.objects.filter(stock__lte=threshold)
    recent = Order.objects.select_related("payment").order_by("-created_at", "-id")[:5]
    return {
        "totals": {**totals(), "lowStockBooks": low.count(), "pendingPayments": pending_payments()},
        "lowStockBooks": [{"id": b.id, "name": b.name, "stock": b.stock} for b in low.order_by("stock", "name")[:6]],
        "recentOrders": [{"orderId": o.order_id, "userName": o.customer_name, "orderDate": iso(o.created_at),
                          "total": num(o.total), "orderStatus": o.order_status, "paymentStatus": o.payment.status}
                         for o in recent],
        "orderStatus": order_status_counts(),
    }


def customers():
    """`orders` excludes cancelled orders; `spending` counts verified payments only."""
    spending = (Payment.objects.filter(order__user=OuterRef("pk"), status="Paid")
                .values("order__user").annotate(total=Sum("amount")).values("total"))
    money_field = DecimalField(max_digits=12, decimal_places=2)
    rows = (User.objects.filter(role="customer")
            .annotate(order_count=Count("orders", filter=~Q(orders__order_status="Cancelled")),
                      last_order_at=Max("orders__created_at"),
                      spending=Coalesce(Subquery(spending, output_field=money_field), Value(0), output_field=money_field))
            .order_by("-spending", "-created_at"))
    return [{"id": u.id, "name": u.name, "email": u.email, "phone": u.phone or "-",
             "registeredDate": iso(u.created_at), "lastLoginAt": iso(u.last_login),
             "lastOrderDate": iso(u.last_order_at), "orders": u.order_count, "spending": num(u.spending)} for u in rows]
