from rest_framework import serializers

from core.fields import Text
from core.utils import num

from .images import IMAGE_MAX, validate_image


class NumberOrBlank(serializers.IntegerField):
    def __init__(self, label, low, high):
        super().__init__(
            required=False, allow_null=True, default=None, min_value=low, max_value=high,
            error_messages={"invalid": f"{label} must be a whole number.",
                            "min_value": f"{label} must be at least {low}.",
                            "max_value": f"{label} must be at most {high}."})

    def validate_empty_values(self, data):
        return super().validate_empty_values(None if data == "" else data)


class BookSerializer(serializers.Serializer):
    name = Text("Book name", 2, 200)
    author = Text("Author", 2, 120)
    genre = Text("Genre", 2, 60)
    price = serializers.FloatField(min_value=0, max_value=1_000_000, error_messages={
        "required": "Price must be a number.", "invalid": "Price must be a number.",
        "min_value": "Price cannot be negative.", "max_value": "Price is too high."})
    stock = serializers.IntegerField(min_value=0, max_value=1_000_000, error_messages={
        "required": "Stock must be a number.", "invalid": "Stock must be a whole number.",
        "min_value": "Stock cannot be negative.", "max_value": "Stock is too high."})
    pages = NumberOrBlank("Pages", 1, 20000)
    language = Text("Language", 0, 40, optional=True)
    publicationYear = NumberOrBlank("Publication year", 1000, 2200)
    description = Text("Description", 0, 5000, optional=True)
    image = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, default="", max_length=IMAGE_MAX, validators=[validate_image],
        error_messages={"max_length": "Image is too large. Use an image under about 400 KB or paste an image URL."})


def book_data(b):
    return {
        "id": b.id, "name": b.name, "author": b.author, "genre": b.genre, "price": num(b.price), "stock": b.stock,
        "pages": b.pages if b.pages is not None else "", "language": b.language or "English",
        "publicationYear": b.publication_year if b.publication_year is not None else "",
        "description": b.description or "", "image": b.image or "",
    }
