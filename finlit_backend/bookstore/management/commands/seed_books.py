import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from bookstore.models import Book


class Command(BaseCommand):
    help = "Load the starter books (from the old sample-data.sql). Existing ids are left untouched."

    @transaction.atomic
    def handle(self, *args, **options):
        rows = json.loads((Path(settings.BASE_DIR) / "data" / "sample_books.json").read_text(encoding="utf-8"))
        existing = set(Book.objects.values_list("id", flat=True))
        new = [Book(**row) for row in rows if row["id"] not in existing]
        Book.objects.bulk_create(new)
        self.stdout.write(f"Added {len(new)} books ({len(rows) - len(new)} already present).")
