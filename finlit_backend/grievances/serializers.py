from rest_framework import serializers

from core.fields import Text, pattern
from core.utils import iso

from .models import CATEGORIES, STATUSES


def _choice(label, choices):
    message = f"{label} must be one of: {', '.join(choices)}."
    return serializers.ChoiceField(choices=choices, error_messages={"required": message, "invalid_choice": message})


class CreateGrievanceSerializer(serializers.Serializer):
    category = _choice("Category", CATEGORIES)
    subject = Text("Subject", 3, 150)
    message = Text("Message", 10, 3000)
    orderId = serializers.CharField(required=False, allow_blank=True, allow_null=True, default="",
                                    validators=[pattern(r"FL-[0-9]{8}-[A-Z0-9]{5}", "Invalid order id.")])


class RespondSerializer(serializers.Serializer):
    status = _choice("Status", STATUSES)
    response = serializers.CharField(required=False, allow_blank=True, allow_null=True, default="", max_length=3000,
                                     error_messages={"max_length": "Response is too long."})

    def validate(self, data):
        if data["status"] == "Resolved" and not data["response"]:
            raise serializers.ValidationError(
                {"response": "Please write a response before marking a complaint as Resolved."})
        return data


def grievance_data(g):
    return {
        "id": g.grievance_id, "orderId": g.order.order_id if g.order else "", "category": g.category,
        "subject": g.subject, "message": g.message, "status": g.status, "response": g.admin_response or "",
        "respondedAt": iso(g.responded_at), "createdAt": iso(g.created_at), "updatedAt": iso(g.updated_at),
        "customerName": g.user.name, "customerEmail": g.user.email,
    }
