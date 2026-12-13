"""Checkout, cancellation and delivery tracking.

Lock order everywhere: cart rows -> payment+order -> books (sorted by id).
"""
from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone

from bookstore.models import Book
from cart.models import CartItem
from cart.services import delivery_for, stock_issue
from core.errors import bad_request, conflict, not_found
from core.utils import iso, money, public_id
from payments.models import Payment, Receipt

from .models import DELIVERY_FLOW, Order, OrderItem, OrderStatusHistory
from .serializers import order_data


def orders_queryset():
    return Order.objects.select_related("payment").prefetch_related("items")


def order_detail(order_id, user=None):
    query = orders_queryset().filter(order_id=order_id)
    if user is not None:
        query = query.filter(user=user)
    order = query.first()
    if not order:
        raise not_found("Order not found.")
    receipt = Receipt.objects.filter(order=order).first()
    return {
        **order_data(order),
        "history": [{"status": h.status, "note": h.note or "", "date": iso(h.created_at)}
                    for h in order.history.order_by("id")],
        "receipt": {"receiptNumber": receipt.receipt_number, "issuedAt": iso(receipt.issued_at)} if receipt else None,
    }


def _create_unique(model, field, make_value, **values):
    """Insert with a random public id, retrying on the (very unlikely) collision."""
    for attempt in range(5):
        try:
            with transaction.atomic():
                return model.objects.create(**{field: make_value()}, **values)
        except IntegrityError:
            if attempt == 4:
                raise


def place_order(user, delivery):
    with transaction.atomic():
        cart = list(CartItem.objects.select_for_update().filter(user=user).order_by("book_id"))
        if not cart:
            raise bad_request("Your cart is empty.")
        books = {b.id: b for b in Book.objects.select_for_update().filter(pk__in=[c.book_id for c in cart]).order_by("id")}

        issues, lines = [], []
        for row in cart:
            book = books.get(row.book_id)
            if not book:
                issues.append({"bookId": row.book_id, "name": row.book_id,
                               "message": "A book in your cart is no longer available."})
                continue
            issue = stock_issue(book, row.quantity)
            if issue:
                issues.append(issue)
            else:
                lines.append((book, row.quantity, money(book.price * row.quantity)))
        if issues:
            raise conflict("Some books in your cart are no longer available in the requested quantity.", issues=issues)

        # Totals come from the locked database prices; the browser never sends a price.
        subtotal = money(sum((total for _, _, total in lines), money(0)))
        charge = delivery_for(subtotal)
        order = _create_unique(
            Order, "order_id", lambda: public_id("FL"),
            user=user, customer_name=user.name, customer_email=user.email, delivery_name=delivery["fullName"],
            delivery_phone=delivery["phone"], delivery_address=delivery["address"], delivery_city=delivery["city"],
            delivery_notes=delivery["notes"] or None, subtotal=subtotal, delivery_charge=charge, total=subtotal + charge,
        )
        OrderItem.objects.bulk_create([
            OrderItem(order=order, book=book, book_name=book.name, author=book.author, genre=book.genre,
                      price=book.price, quantity=quantity, line_total=total)
            for book, quantity, total in lines
        ])
        for book, quantity, _ in lines:
            updated = Book.objects.filter(pk=book.pk, stock__gte=quantity).update(
                stock=F("stock") - quantity, updated_at=timezone.now())
            if updated != 1:
                raise conflict(f'"{book.name}" just went out of stock. Please review your cart.')

        # Always Pending: only an administrator can mark it Paid.
        _create_unique(Payment, "reference", lambda: public_id("PAY", 8), order=order, user=user, amount=order.total)
        OrderStatusHistory.objects.create(order=order, status="Processing",
                                          note="Order placed. Waiting for payment.", changed_by=user)
        CartItem.objects.filter(user=user).delete()
    return order_detail(order.order_id, user)


def restore_stock(order):
    for item in order.items.filter(book__isnull=False).order_by("book_id"):
        Book.objects.filter(pk=item.book_id).update(stock=F("stock") + item.quantity, updated_at=timezone.now())


def set_status(order, status, note, actor):
    order.order_status, order.updated_at = status, timezone.now()
    order.save(update_fields=["order_status", "updated_at"])
    OrderStatusHistory.objects.create(order=order, status=status, note=note or None, changed_by=actor)


def locked_payment(**lookup):
    """Locks the payment row and its order row together."""
    return Payment.objects.select_for_update().select_related("order").filter(**lookup).first()


def cancel_order(user, order_id):
    with transaction.atomic():
        payment = locked_payment(order__order_id=order_id, order__user=user)
        if not payment:
            raise not_found("Order not found.")
        order = payment.order
        if order.order_status != "Processing" or payment.status != "Pending":
            raise conflict("This order can no longer be cancelled because payment has already been handled.")
        restore_stock(order)
        set_status(order, "Cancelled", "Cancelled by the customer before payment.", user)
        payment.status, payment.admin_note, payment.updated_at = "Failed", "Order cancelled by customer", timezone.now()
        payment.save(update_fields=["status", "admin_note", "updated_at"])
    return order_detail(order_id, user)


def update_delivery_status(admin, order_id, status, note):
    """Nothing ships before payment is verified; status only moves forward."""
    with transaction.atomic():
        payment = locked_payment(order__order_id=order_id)
        if not payment:
            raise not_found("Order not found.")
        order = payment.order
        if order.order_status == "Cancelled":
            raise conflict("This order was cancelled and cannot be updated.")
        if order.order_status == "Delivered":
            raise conflict("This order has already been delivered.")
        if payment.status != "Paid":
            raise conflict("Payment has not been verified yet. Verify the payment before shipping this order.")
        if DELIVERY_FLOW.index(status) <= DELIVERY_FLOW.index(order.order_status):
            raise conflict(f'This order is already "{order.order_status}". Status can only move forward.')
        set_status(order, status, note, admin)
    return order_detail(order_id)


def build_receipt(user, order_id):
    order = order_detail(order_id, user)
    receipt = order["receipt"] or {}
    return {
        "receiptNumber": receipt.get("receiptNumber"), "issuedAt": receipt.get("issuedAt"),
        "isPaid": order["payment"]["status"] == "Paid",
        **{k: order[k] for k in ("orderId", "orderDate", "orderStatus")},
        "customer": {"name": user.name, "email": user.email, "phone": user.phone or ""},
        **{k: order[k] for k in ("delivery", "items", "subtotal", "deliveryCharge", "total", "payment")},
        "merchantName": settings.STORE["merchant_name"],
    }
