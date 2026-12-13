import re

from django.db import connection, transaction
from django.utils import timezone

from core.errors import not_found
from core.utils import money

from .images import discard_image, store_image
from .models import Book


def _fields(data):
    return {
        "name": data["name"], "author": data["author"], "genre": data["genre"], "price": money(data["price"]),
        "stock": data["stock"], "pages": data["pages"], "language": data["language"] or "English",
        "publication_year": data["publicationYear"], "description": data["description"] or "",
    }


def next_book_id():
    """BOOK001, BOOK002 ... one above the highest number in use. Call inside a transaction."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_advisory_xact_lock(hashtext('finlit.book_id'))")
    ids = Book.objects.filter(id__regex=r"^BOOK[0-9]+$").values_list("id", flat=True)
    highest = max((int(re.sub(r"\D", "", i)) for i in ids), default=0)
    return f"BOOK{highest + 1:03d}"


@transaction.atomic
def create_book(data):
    fields = _fields(data)
    fields["image"] = store_image(data["image"])
    return Book.objects.create(id=next_book_id(), **fields)


@transaction.atomic
def update_book(book_id, data):
    book = Book.objects.select_for_update().filter(pk=book_id).first()
    if not book:
        raise not_found("Book not found.")
    old_image = book.image
    for key, value in _fields(data).items():
        setattr(book, key, value)
    book.image, book.updated_at = store_image(data["image"]), timezone.now()
    book.save()
    if old_image != book.image:
        transaction.on_commit(lambda: discard_image(old_image))
    return book


@transaction.atomic
def delete_book(book_id):
    """Order lines keep their own copy of name/price; carts drop the book."""
    book = Book.objects.select_for_update().filter(pk=book_id).first()
    if not book:
        raise not_found("Book not found.")
    image = book.image
    book.delete()
    transaction.on_commit(lambda: discard_image(image))
