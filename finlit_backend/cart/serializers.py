from rest_framework import serializers

from core.fields import pattern

QTY = {"invalid": "Quantity must be a number.", "required": "Quantity must be a number.",
       "min_value": "Quantity must be at least 1.", "max_value": "Quantity is too large."}


class CartAddSerializer(serializers.Serializer):
    bookId = serializers.CharField(
        validators=[pattern(r"[A-Za-z0-9_-]{1,20}", "Invalid book id.")],
        error_messages={"required": "Invalid book id.", "blank": "Invalid book id."})
    quantity = serializers.IntegerField(min_value=1, max_value=1000, default=1, error_messages=QTY)


class CartQuantitySerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=1000, error_messages=QTY)
