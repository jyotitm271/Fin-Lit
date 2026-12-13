import secrets
from datetime import timezone as dt_timezone
from decimal import ROUND_HALF_UP, Decimal

from django.utils import timezone

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I


def iso(value):
    """Same text as JavaScript's Date.toISOString()."""
    if not value:
        return None
    return value.astimezone(dt_timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def money(value):
    return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def num(value):
    """Decimal -> JSON number (550 rather than 550.0)."""
    value = float(value or 0)
    return int(value) if value.is_integer() else value


def _code(length):
    return "".join(secrets.choice(ALPHABET) for _ in range(length))


def public_id(prefix, length=5):
    return f"{prefix}-{timezone.localtime():%Y%m%d}-{_code(length)}"
