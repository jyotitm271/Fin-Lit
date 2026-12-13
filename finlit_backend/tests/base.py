import itertools
import tempfile

from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from accounts.models import User
from bookstore.models import Book
from financial_knowledge import loader

PASSWORD = "Passw0rd!x"
ADMIN_PASSWORD = "Admin-Test-2026"
DELIVERY = {"fullName": "Test Buyer", "phone": "9812345678", "address": "Baneshwor 10", "city": "Kathmandu", "notes": ""}
_counter = itertools.count(1)


@override_settings(RATE_LIMITS_ENABLED=False, MEDIA_ROOT=tempfile.mkdtemp(), MEDIA_PUBLIC_BASE="",
                   STORE={"delivery_charge": 100, "free_delivery_threshold": 1000, "max_qty_per_book": 10,
                          "low_stock_threshold": 5, "merchant_name": "FinLit Bookstore", "merchant_qr_image": ""})
class Base(APITestCase):
    @classmethod
    def setUpTestData(cls):
        User.objects.create_user("admin@test.local", ADMIN_PASSWORD, name="Admin", role="admin")
        for book_id, name, price, stock in [("BOOK001", "Alpha Money", 500, 20), ("BOOK002", "Beta Invest", 650, 10),
                                            ("BOOK003", "Gamma Save", 450, 12), ("BOOK004", "Delta Rare", 900, 1)]:
            Book.objects.create(id=book_id, name=name, author=f"Author {book_id}", genre="Saving", price=price, stock=stock)

    def setUp(self):
        cache.clear()
        self.admin = self.login("admin@test.local", ADMIN_PASSWORD, "/api/auth/admin/login")

    def call(self, method, url, client=None, data=None, status=None):
        client = client or APIClient()
        response = getattr(client, method)(url, data, format="json") if method != "get" else client.get(url)
        if status is not None:
            self.assertEqual(response.status_code, status, f"{method} {url}: {response.content[:600]}")
        return response

    def client_for(self, token):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return client

    def login(self, email, password=PASSWORD, url="/api/auth/login"):
        return self.client_for(self.call("post", url, data={"email": email, "password": password}, status=200).json()["token"])

    def customer(self):
        email = f"c{next(_counter)}@test.local"
        body = self.call("post", "/api/auth/register",
                         data={"name": "Test Customer", "email": email, "phone": "9800000000", "password": PASSWORD},
                         status=201).json()
        client = self.client_for(body["token"])
        client.email, client.tokens = email, body
        return client

    def order(self, client, book_id="BOOK001", quantity=1):
        self.call("delete", "/api/cart", client, status=200)
        self.call("post", "/api/cart/items", client, {"bookId": book_id, "quantity": quantity}, 201)
        return self.call("post", "/api/orders", client, {"delivery": DELIVERY}, 201).json()["order"]

    def verify(self, order, txn=None, amount=None, status=200):
        return self.call("post", f"/api/admin/payments/{order['paymentReference']}/verify", self.admin,
                         {"transactionId": txn or f"TXN{next(_counter):08d}",
                          "amountReceived": order["total"] if amount is None else amount}, status)

    def stock(self, book_id):
        return Book.objects.get(pk=book_id).stock


class CatalogueBase(Base):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        loader.load()
