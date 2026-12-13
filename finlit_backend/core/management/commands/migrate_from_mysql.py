"""Copy business data from the old MySQL database into PostgreSQL.

Reads MySQL only (nothing there is changed). Writes everything in one PostgreSQL
transaction and refuses to run if the target already holds business data.
The financial catalogue is NOT copied: import_catalogue is its source.
Old login sessions are not copied; everyone signs in again.
"""
import os
from datetime import timezone as dt_timezone

from django.core.management.base import BaseCommand, CommandError
from django.core.management.color import no_style
from django.db import connection, transaction

from accounts.models import User
from bookstore.images import store_image
from bookstore.models import Book
from cart.models import CartItem
from grievances.models import Grievance
from orders.models import Order, OrderItem, OrderStatusHistory
from payments.models import Payment, Receipt

# (MySQL table, model, {mysql column: django attribute} for names that differ)
TABLES = [
    ("users", User, {"password_hash": "password", "last_login_at": "last_login"}),
    ("books", Book, {}),
    ("cart_items", CartItem, {}),
    ("orders", Order, {}),
    ("order_items", OrderItem, {}),
    ("order_status_history", OrderStatusHistory, {"changed_by": "changed_by_id"}),
    ("payments", Payment, {"verified_by": "verified_by_id"}),
    ("receipts", Receipt, {}),
    ("grievances", Grievance, {"responded_by": "responded_by_id"}),
]


class Rollback(Exception):
    pass


def convert(model, renames, row):
    values = {}
    for column, value in row.items():
        name = renames.get(column, column)
        if hasattr(value, "tzinfo") and value is not None and value.tzinfo is None:
            value = value.replace(tzinfo=dt_timezone.utc)  # the old app stored UTC
        values[name] = value
    if model is User:
        values["password"] = "bcrypt$" + values["password"]
        values["email"] = values["email"].lower()
        values["is_active"] = bool(values["is_active"])
    if model is Book:
        image = values.get("image") or ""
        if image.startswith("images/"):
            image = "/" + image  # so covers also load on /books/<id>
        try:
            values["image"] = store_image(image)
        except Exception:
            values["image"] = image
    return model(**values)


class Command(BaseCommand):
    help = "Migrate users, books, carts, orders, payments, receipts and complaints from MySQL."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Do everything, then roll back.")

    def handle(self, *args, **options):
        try:
            import pymysql
        except ImportError:
            raise CommandError("pip install PyMySQL")
        env = os.environ.get
        source = pymysql.connect(
            host=env("MYSQL_HOST", "localhost"), port=int(env("MYSQL_PORT", "3306")), user=env("MYSQL_USER", "root"),
            password=env("MYSQL_PASSWORD", ""), database=env("MYSQL_DATABASE", "finlit_db"), charset="utf8mb4",
            cursorclass=pymysql.cursors.DictCursor)
        busy = [m._meta.db_table for _, m, _ in TABLES if m.objects.exists()]
        if busy:
            raise CommandError(f"Target tables already contain data: {', '.join(busy)}. "
                               "Run this on a freshly migrated database, before create_admin / seed_books.")
        try:
            with transaction.atomic(), source.cursor() as cursor:
                cursor.execute("SET time_zone = '+00:00'")
                cursor.execute("START TRANSACTION WITH CONSISTENT SNAPSHOT")
                for table, model, renames in TABLES:
                    cursor.execute(f"SELECT * FROM `{table}`")
                    rows = cursor.fetchall()
                    if model is CartItem:  # composite key in MySQL; ids are generated here
                        rows = sorted(rows, key=lambda r: (r["user_id"], r["created_at"], r["book_id"]))
                    model.objects.bulk_create([convert(model, renames, r) for r in rows], batch_size=500)
                    copied = model.objects.count()
                    if copied != len(rows):
                        raise CommandError(f"{table}: {len(rows)} in MySQL but {copied} copied.")
                    self.stdout.write(f"  {table:<22}{copied:>7}")
                with connection.cursor() as pg:
                    for statement in connection.ops.sequence_reset_sql(no_style(), [m for _, m, _ in TABLES]):
                        pg.execute(statement)
                    pg.execute("SET CONSTRAINTS ALL IMMEDIATE")
                if options["dry_run"]:
                    raise Rollback
        except Rollback:
            self.stdout.write("Dry run: rolled back, nothing saved.")
            return
        finally:
            source.close()
        self.stdout.write(self.style.SUCCESS("MySQL data migrated."))
