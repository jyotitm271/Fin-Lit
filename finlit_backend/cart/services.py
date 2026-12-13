from django.conf import settings
from django.db import transaction

from bookstore.models import Book
from core.errors import conflict, not_found
from core.utils import money, num

from .models import CartItem


def max_qty():
    return settings.STORE["max_qty_per_book"]


def delivery_for(subtotal):
    """Charged below the threshold, free at or above it."""
    if 0 < subtotal < settings.STORE["free_delivery_threshold"]:
        return money(settings.STORE["delivery_charge"])
    return money(0)


def _item(row):
    b = row.book
    return {"id": b.id, "name": b.name, "author": b.author or "", "genre": b.genre or "", "price": num(b.price),
            "quantity": row.quantity, "image": b.image or "", "stock": b.stock}


def _rows(user):
    return CartItem.objects.filter(user=user).select_related("book").order_by("created_at", "book_id")


def _cart(rows, adjusted=False):
    subtotal = money(sum((r.book.price * r.quantity for r in rows), money(0)))
    delivery = delivery_for(subtotal)
    return {
        "items": [_item(r) for r in rows],
        "itemCount": sum(r.quantity for r in rows),
        "subtotal": num(subtotal), "deliveryCharge": num(delivery), "total": num(subtotal + delivery),
        "adjusted": adjusted, "freeDeliveryThreshold": settings.STORE["free_delivery_threshold"],
    }


@transaction.atomic
def get_cart(user):
    """Removes sold-out books and lowers quantities above the available stock."""
    valid, adjusted = [], False
    for row in _rows(user):
        allowed = max(0, min(row.book.stock, max_qty()))
        if allowed <= 0:
            row.delete()
            adjusted = True
            continue
        if row.quantity > allowed:
            row.quantity = allowed
            row.save(update_fields=["quantity"])
            adjusted = True
        valid.append(row)
    return _cart(valid, adjusted)


def _book(book_id):
    book = Book.objects.filter(pk=book_id).first()
    if not book:
        raise not_found("This book could not be found.")
    return book


def _add_error(book, existing, adding):
    if book.stock <= 0:
        return "This book is sold out."
    wanted = existing + adding
    if wanted > book.stock:
        if existing > 0:
            if adding == 1:
                return "You cannot add more than the available stock."
            return f"Only {book.stock} copy/copies of this book are available."
        return f"Only {book.stock} copy/copies are available."
    if wanted > max_qty():
        return f"You can order at most {max_qty()} copies of a book."
    return None


def add_item(user, book_id, quantity):
    with transaction.atomic():
        book = _book(book_id)
        row = CartItem.objects.select_for_update().filter(user=user, book=book).first()
        error = _add_error(book, row.quantity if row else 0, quantity)
        if error:
            raise conflict(error)
        if row:
            row.quantity += quantity
            row.save(update_fields=["quantity"])
        else:
            CartItem.objects.create(user=user, book=book, quantity=quantity)
    return get_cart(user)


def set_quantity(user, book_id, quantity):
    """Returns (cart, notice). Too-large values are lowered to what is available."""
    book = _book(book_id)
    rows = CartItem.objects.filter(user=user, book=book)
    if not rows.exists():
        raise not_found("That book is not in your cart.")
    allowed = max(0, min(book.stock, max_qty()))
    notice = None
    if allowed <= 0:
        rows.delete()
        return get_cart(user), f'"{book.name}" is sold out and was removed from your cart.'
    if quantity > allowed:
        quantity = allowed
        if allowed < max_qty() or book.stock <= max_qty():
            notice = f"Only {book.stock} copy/copies are currently available."
        else:
            notice = f"You can order at most {max_qty()} copies of a book."
    rows.update(quantity=quantity)
    return get_cart(user), notice


def remove_item(user, book_id):
    CartItem.objects.filter(user=user, book_id=book_id).delete()
    return get_cart(user)


def clear_cart(user):
    CartItem.objects.filter(user=user).delete()
    return get_cart(user)


def buy_now(user, book_id, quantity):
    """The cart becomes just this book."""
    with transaction.atomic():
        book = _book(book_id)
        error = _add_error(book, 0, quantity)
        if error:
            raise conflict(error)
        CartItem.objects.filter(user=user).delete()
        CartItem.objects.create(user=user, book=book, quantity=quantity)
    return get_cart(user)


def stock_issue(book, quantity):
    if book.stock <= 0:
        message = f'"{book.name}" is sold out.'
    elif quantity > book.stock:
        message = f'Only {book.stock} copy/copies of "{book.name}" are available.'
    elif quantity > max_qty():
        message = f'You can order at most {max_qty()} copies of "{book.name}".'
    else:
        return None
    return {"bookId": book.id, "name": book.name, "message": message}


def validate_cart(user):
    rows = list(_rows(user))
    if not rows:
        raise conflict("Your cart is empty.", issues=[])
    issues = [i for i in (stock_issue(r.book, r.quantity) for r in rows) if i]
    if issues:
        raise conflict("Some books in your cart are no longer available in the requested quantity.", issues=issues)
    return {"valid": True, "cart": _cart(rows)}
