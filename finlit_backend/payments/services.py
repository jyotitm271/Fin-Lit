import base64
import io

import qrcode
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from core.errors import conflict, not_found
from core.utils import money, num
from orders.models import OrderStatusHistory
from orders.services import locked_payment, restore_stock, set_status

from .models import Payment, Receipt
from .serializers import payment_data


def _qr(payment):
    if settings.STORE["merchant_qr_image"]:
        return {"source": "merchant", "imageUrl": settings.STORE["merchant_qr_image"]}
    text = "\n".join([
        "FinLit payment", f"Merchant: {settings.STORE['merchant_name']}", f"Reference: {payment.reference}",
        f"Order: {payment.order.order_id}", f"Amount: Rs. {payment.amount:.2f}",
    ])
    buffer = io.BytesIO()
    qrcode.make(text, box_size=8, border=1).save(buffer, format="PNG")
    return {"source": "generated", "imageUrl": "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()}


def customer_payment(user, order_id):
    payment = Payment.objects.select_related("order").filter(order__order_id=order_id, order__user=user).first()
    if not payment:
        raise not_found("Payment not found for this order.")
    return {"payment": payment_data(payment), "qr": _qr(payment), "merchantName": settings.STORE["merchant_name"]}


def _save_unique_txn(payment, fields, message):
    try:
        with transaction.atomic():
            payment.save(update_fields=fields)
    except IntegrityError:
        raise conflict(message)


def submit_payment(user, order_id, transaction_id, note):
    """Records the customer's claim. NEVER changes the status."""
    with transaction.atomic():
        payment = locked_payment(order__order_id=order_id, order__user=user)
        if not payment:
            raise not_found("Payment not found for this order.")
        if payment.order.order_status == "Cancelled":
            raise conflict("This order was cancelled.")
        if payment.status == "Paid":
            raise conflict("This payment has already been verified.")
        if payment.status == "Failed":
            raise conflict("This payment was marked as failed. Please place a new order.")
        now = timezone.now()
        payment.transaction_id, payment.payer_note = transaction_id, note or None
        payment.submitted_at = payment.updated_at = now
        _save_unique_txn(payment, ["transaction_id", "payer_note", "submitted_at", "updated_at"],
                         "That transaction ID has already been used for another payment.")
    return customer_payment(user, order_id)


def _admin_view(reference):
    return payment_data(Payment.objects.select_related("order").get(reference=reference))


def verify_payment(admin, reference, transaction_id, amount_received, note):
    """The ONLY code path that sets a payment to Paid and issues the receipt."""
    with transaction.atomic():
        payment = locked_payment(reference=reference)
        if not payment:
            raise not_found("Payment not found.")
        order = payment.order
        if payment.status == "Paid":
            raise conflict("This payment is already verified.")
        if payment.status == "Failed" or order.order_status == "Cancelled":
            raise conflict("This payment was rejected or the order was cancelled. It cannot be verified.")
        received = money(amount_received)
        if received != payment.amount:
            raise conflict(
                f"Amount received (Rs. {num(received)}) does not match the amount due (Rs. {num(payment.amount)}). "
                "Reject the payment or ask the customer to pay the correct amount.")
        now = timezone.now()
        payment.status, payment.transaction_id, payment.amount_received = "Paid", transaction_id, received
        payment.verified_by, payment.admin_note = admin, note or None
        payment.verified_at = payment.updated_at = now
        _save_unique_txn(payment, ["status", "transaction_id", "amount_received", "verified_by", "admin_note",
                                   "verified_at", "updated_at"],
                         "That transaction ID is already linked to another payment.")
        Receipt.objects.create(receipt_number="RCT-" + order.order_id.removeprefix("FL-"), order=order, payment=payment)
        OrderStatusHistory.objects.create(order=order, status=order.order_status,
                                          note="Payment verified by the store.", changed_by=admin)
    return _admin_view(reference)


def reject_payment(admin, reference, note):
    """Payment becomes Failed, the order is cancelled and stock returns."""
    with transaction.atomic():
        payment = locked_payment(reference=reference)
        if not payment:
            raise not_found("Payment not found.")
        if payment.status != "Pending":
            raise conflict(f"This payment is already marked {payment.status}.")
        now = timezone.now()
        payment.status, payment.verified_by, payment.admin_note = "Failed", admin, note
        payment.verified_at = payment.updated_at = now
        payment.save(update_fields=["status", "verified_by", "admin_note", "verified_at", "updated_at"])
        if payment.order.order_status != "Cancelled":
            restore_stock(payment.order)
            set_status(payment.order, "Cancelled", f"Payment rejected: {note}"[:255], admin)
    return _admin_view(reference)
