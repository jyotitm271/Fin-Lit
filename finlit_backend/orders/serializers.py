from rest_framework import serializers

from accounts.serializers import phone_field
from core.fields import Text
from core.utils import iso, num
from orders.models import DELIVERY_FLOW


class DeliverySerializer(serializers.Serializer):
    fullName = Text("Full name", 2, 100)
    phone = phone_field()
    address = Text("Address", 5, 255)
    city = Text("City", 2, 80)
    notes = Text("Delivery notes", 0, 500, optional=True)


class PlaceOrderSerializer(serializers.Serializer):
    delivery = DeliverySerializer(error_messages={"required": "Delivery details are required."})


class StatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=DELIVERY_FLOW, error_messages={
        "required": f"Status must be one of: {', '.join(DELIVERY_FLOW)}.",
        "invalid_choice": f"Status must be one of: {', '.join(DELIVERY_FLOW)}."})
    note = Text("Note", 0, 255, optional=True)


def payment_summary(p):
    return {"reference": p.reference, "status": p.status, "method": p.method,
            "transactionId": p.transaction_id or "", "submittedAt": iso(p.submitted_at),
            "verifiedAt": iso(p.verified_at), "adminNote": p.admin_note or ""}


def item_data(i):
    return {"bookId": i.book_id, "id": i.book_id, "name": i.book_name, "author": i.author, "genre": i.genre,
            "price": num(i.price), "quantity": i.quantity, "lineTotal": num(i.line_total)}


def order_data(o, with_items=True):
    p = o.payment
    items = sorted(o.items.all(), key=lambda i: i.id)
    data = {
        "orderId": o.order_id, "userName": o.customer_name, "email": o.customer_email, "phone": o.delivery_phone,
        "orderDate": iso(o.created_at), "subtotal": num(o.subtotal), "deliveryCharge": num(o.delivery_charge),
        "total": num(o.total), "orderStatus": o.order_status, "paymentStatus": p.status, "paymentMethod": p.method,
        "paymentReference": p.reference, "itemCount": sum(i.quantity for i in items),
        "delivery": {"fullName": o.delivery_name, "phone": o.delivery_phone, "address": o.delivery_address,
                     "city": o.delivery_city, "notes": o.delivery_notes or ""},
        "payment": payment_summary(p),
    }
    if with_items:
        data["items"] = [item_data(i) for i in items]
    return data
