from datetime import date, datetime, time, timedelta

from django.conf import settings
from django.db.models import Count, Max, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from bookstore.models import Book
from core.utils import iso, money, num
from dashboard import services as dash
from grievances.models import STATUSES, Grievance
from orders.models import OrderItem
from payments.models import Payment


def date_range(start, end):
    """Nepal-local calendar days -> aware datetime bounds."""
    def midnight(day):
        return timezone.make_aware(datetime.combine(day, time.min))

    return (midnight(date.fromisoformat(start)) if start else None,
            midnight(date.fromisoformat(end) + timedelta(days=1)) if end else None)


def within(queryset, column, bounds):
    start, end = bounds
    if start:
        queryset = queryset.filter(**{f"{column}__gte": start})
    if end:
        queryset = queryset.filter(**{f"{column}__lt": end})
    return queryset


def _average(total, count):
    return num(money(total / count)) if count else 0


def _grievance_counts(queryset):
    summary = {"total": 0, **dict.fromkeys(STATUSES, 0)}
    for row in queryset.values("status").annotate(n=Count("id")):
        summary[row["status"]] = row["n"]
        summary["total"] += row["n"]
    return summary


def overview(bounds):
    threshold = settings.STORE["low_stock_threshold"]
    paid = dash.revenue()
    sold = OrderItem.objects.filter(order__payment__status="Paid").aggregate(n=Sum("quantity"))["n"] or 0
    return {
        "totals": dash.totals(),
        "orderStatus": dash.order_status_counts(),
        "sales": {"paidOrders": paid["n"], "pendingPayments": dash.pending_payments(), "booksSold": sold,
                  "averageOrderValue": _average(paid["total"], paid["n"])},
        "inventory": {"available": Book.objects.filter(stock__gt=threshold).count(),
                      "low": Book.objects.filter(stock__range=(1, threshold)).count(),
                      "soldOut": Book.objects.filter(stock=0).count()},
        "grievances": _grievance_counts(Grievance.objects.all()),
    }


def sales(bounds):
    paid = within(Payment.objects.filter(status="Paid"), "verified_at", bounds)
    lines = within(OrderItem.objects.filter(order__payment__status="Paid"), "order__payment__verified_at", bounds)
    total = paid.aggregate(n=Count("id"), revenue=Sum("amount"))
    daily = (paid.annotate(day=TruncDate("verified_at", tzinfo=timezone.get_current_timezone()))
             .values("day").annotate(orders=Count("id"), revenue=Sum("amount")).order_by("-day"))
    by_book = (lines.values("book_id", "book_name")
               .annotate(top_genre=Max("genre"), sold=Sum("quantity"), revenue=Sum("line_total"))
               .order_by("-revenue", "-sold"))
    by_genre = lines.values("genre").annotate(sold=Sum("quantity"), revenue=Sum("line_total")).order_by("-revenue")
    return {
        "summary": {"paidOrders": total["n"], "revenue": num(total["revenue"]),
                    "booksSold": lines.aggregate(n=Sum("quantity"))["n"] or 0,
                    "averageOrderValue": _average(total["revenue"], total["n"])},
        "daily": [{"date": d["day"].isoformat(), "orders": d["orders"], "revenue": num(d["revenue"])} for d in daily],
        "byBook": [{"bookId": b["book_id"] or "-", "name": b["book_name"], "genre": b["top_genre"],
                    "quantity": b["sold"], "revenue": num(b["revenue"])} for b in by_book],
        "byGenre": [{"genre": g["genre"], "quantity": g["sold"], "revenue": num(g["revenue"])} for g in by_genre],
    }


def payments(bounds):
    query = within(Payment.objects.all(), "created_at", bounds)
    summary = {s: {"count": 0, "amount": 0} for s in ("Pending", "Paid", "Failed")}
    for row in query.values("status").annotate(n=Count("id"), total=Sum("amount")):
        summary[row["status"]] = {"count": row["n"], "amount": num(row["total"])}
    rows = query.select_related("order").order_by("-created_at", "-id")[:1000]
    return {"summary": summary, "rows": [
        {"reference": p.reference, "orderId": p.order.order_id, "customer": p.order.customer_name,
         "email": p.order.customer_email, "amount": num(p.amount), "method": p.method, "status": p.status,
         "transactionId": p.transaction_id or "", "date": iso(p.created_at), "verifiedAt": iso(p.verified_at)}
        for p in rows]}


def customers(bounds):
    rows = dash.customers()
    return {
        "summary": {"totalCustomers": len(rows), "withOrders": sum(1 for c in rows if c["orders"]),
                    "totalSpending": num(money(sum(c["spending"] for c in rows)))},
        "rows": [{**c, "averageOrder": num(money(c["spending"] / c["orders"])) if c["orders"] else 0} for c in rows],
    }


def inventory(bounds):
    threshold = settings.STORE["low_stock_threshold"]
    rows = []
    for b in Book.objects.order_by("stock", "name"):
        status = "Sold Out" if b.stock <= 0 else "Low Stock" if b.stock <= threshold else "Available"
        rows.append({"id": b.id, "name": b.name, "author": b.author, "genre": b.genre, "price": num(b.price),
                     "stock": b.stock, "status": status, "stockValue": num(money(b.price * b.stock))})
    return {"summary": {
        "titles": len(rows), "units": sum(r["stock"] for r in rows),
        "stockValue": num(money(sum(r["stockValue"] for r in rows))),
        "available": sum(r["status"] == "Available" for r in rows),
        "low": sum(r["status"] == "Low Stock" for r in rows),
        "soldOut": sum(r["status"] == "Sold Out" for r in rows), "lowStockThreshold": threshold}, "rows": rows}


def grievances(bounds):
    query = within(Grievance.objects.all(), "created_at", bounds)
    categories = query.values("category").annotate(n=Count("id")).order_by("-n", "category")
    rows = query.select_related("user", "order").order_by("-created_at", "-id")[:1000]
    return {
        "summary": _grievance_counts(query),
        "byCategory": [{"category": c["category"], "count": c["n"]} for c in categories],
        "rows": [{"id": g.grievance_id, "customer": g.user.name, "email": g.user.email,
                  "orderId": g.order.order_id if g.order else "", "category": g.category, "subject": g.subject,
                  "status": g.status, "createdAt": iso(g.created_at), "respondedAt": iso(g.responded_at)}
                 for g in rows],
    }


BUILDERS = {"overview": overview, "sales": sales, "payments": payments, "customers": customers,
            "inventory": inventory, "grievances": grievances}
