"""Uploaded covers arrive as data: URLs from the React form and are stored as media files."""
import base64
import binascii
import io
import re
import uuid

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from PIL import Image
from rest_framework import serializers

IMAGE_MAX = 600_000
DATA_URL = re.compile(r"data:image/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)")
LOCAL_PATH = re.compile(r"/?(images|media)/[A-Za-z0-9 _./-]+")
FORMATS = {"PNG": "png", "JPEG": "jpg", "WEBP": "webp", "GIF": "gif"}


def validate_image(value):
    if not value:
        return
    if re.fullmatch(r"https?://\S+", value, re.I):
        return
    if LOCAL_PATH.fullmatch(value) and ".." not in value:
        return
    if settings.MEDIA_PUBLIC_BASE and value.startswith(settings.MEDIA_PUBLIC_BASE + "/media/"):
        return
    if DATA_URL.fullmatch(value):
        return
    raise serializers.ValidationError("Image must be an http(s) URL or an uploaded PNG, JPG, WEBP or GIF.")


def store_image(value):
    """data: URL -> verified file under MEDIA_ROOT; anything else is returned unchanged."""
    match = DATA_URL.fullmatch(value or "")
    if not match:
        return value or ""
    try:
        raw = base64.b64decode(match.group(2), validate=True)
        with Image.open(io.BytesIO(raw)) as img:
            extension = FORMATS[img.format]
            img.verify()
    except (binascii.Error, ValueError, KeyError, OSError, SyntaxError, Image.DecompressionBombError):
        raise serializers.ValidationError({"image": "The uploaded file is not a valid image."})
    name = default_storage.save(f"books/{uuid.uuid4().hex}.{extension}", ContentFile(raw))
    return f"{settings.MEDIA_PUBLIC_BASE}{settings.MEDIA_URL}{name}"


def discard_image(value):
    """Delete a stored cover once no book uses it."""
    from .models import Book

    prefix = f"{settings.MEDIA_PUBLIC_BASE}{settings.MEDIA_URL}books/"
    if value and value.startswith(prefix) and not Book.objects.filter(image=value).exists():
        default_storage.delete("books/" + value[len(prefix):])
