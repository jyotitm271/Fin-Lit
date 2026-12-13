from rest_framework import serializers

from core.fields import Text, pattern
from core.utils import iso, num


def transaction_field():
    field = Text("Transaction ID", 4, 100)
    field.validators.append(pattern(r"[A-Za-z0-9._\-/ ]+", "Transaction ID may only contain letters, numbers and . _ - /"))
    return field


class SubmitPaymentSerializer(serializers.Serializer):
    transactionId = transaction_field()
    note = Text("Note", 0, 255, optional=True)


class VerifyPaymentSerializer(serializers.Serializer):
    transactionId = transaction_field()
    amountReceived = serializers.FloatField(min_value=0, max_value=100_000_000, error_messages={
        "required": "Enter the amount you received.", "invalid": "Enter the amount you received.",
        "null": "Enter the amount you received."})
    note = Text("Note", 0, 255, optional=True)


class RejectPaymentSerializer(serializers.Serializer):
    note = Text("Reason", 3, 255)


def payment_data(p):
    o = p.order
    return {
        "reference": p.reference, "orderId": o.order_id, "amount": num(p.amount), "method": p.method,
        "status": p.status, "date": iso(p.created_at), "userName": o.customer_name, "email": o.customer_email,
        "transactionId": p.transaction_id or "", "payerNote": p.payer_note or "", "submittedAt": iso(p.submitted_at),
        "amountReceived": None if p.amount_received is None else num(p.amount_received),
        "verifiedAt": iso(p.verified_at), "adminNote": p.admin_note or "", "orderStatus": o.order_status,
    }
