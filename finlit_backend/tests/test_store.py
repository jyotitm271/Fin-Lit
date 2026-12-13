import base64
import io
import threading

from django.db import connections
from django.test import TransactionTestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import User
from accounts.services import issue_tokens
from bookstore.models import Book
from cart.models import CartItem
from orders.models import Order

from .base import DELIVERY, PASSWORD, Base

BOOK = {"name": "Test Book", "author": "Tester", "genre": "Testing", "price": 300, "stock": 4}


def png():
    buffer = io.BytesIO()
    Image.new("RGB", (4, 4), "red").save(buffer, "PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()


class BookTests(Base):
    def test_public_listing_search_and_detail(self):
        book = self.call("get", "/api/books", status=200).json()["books"][0]
        self.assertEqual(set(book), {"id", "name", "author", "genre", "price", "stock", "pages", "language",
                                     "publicationYear", "description", "image"})
        self.assertEqual(len(self.call("get", "/api/books?search=beta").json()["books"]), 1)
        self.assertEqual(len(self.call("get", "/api/books?search=%25").json()["books"]), 0)
        self.assertEqual(len(self.call("get", "/api/books?category=saving").json()["books"]), 4)
        self.assertEqual(self.call("get", "/api/books/categories").json()["categories"], ["Saving"])
        self.call("get", "/api/books/NOPE", status=404)
        self.call("get", "/api/books", self.client_for("stale.token.value"), status=200)

    def test_admin_crud_and_validation(self):
        c = self.customer()
        self.call("post", "/api/books", data=BOOK, status=401)
        self.call("post", "/api/books", c, BOOK, 403)
        for bad in [{"price": -5}, {"stock": 1.5}, {"image": "javascript:alert(1)"}, {"image": "/images/../.env"},
                    {"image": "data:image/png;base64,bm90IGFuIGltYWdl"}]:
            self.call("post", "/api/books", self.admin, {**BOOK, **bad}, 400)
        made = self.call("post", "/api/books", self.admin, {**BOOK, "pages": "", "image": png()}, 201).json()["book"]
        self.assertEqual(made["id"], "BOOK005")
        self.assertTrue(made["image"].startswith("/media/books/"))
        self.assertEqual(self.client.get(made["image"], HTTP_HOST="localhost").status_code, 200)
        self.assertIn(self.client.get("/media/../.env", HTTP_HOST="localhost").status_code, (400, 404))
        edit = {**BOOK, "price": 350, "stock": 9, "pages": 120, "image": made["image"]}
        updated = self.call("put", "/api/books/BOOK005", self.admin, edit, 200).json()["book"]
        self.assertEqual((updated["price"], updated["stock"], updated["image"]), (350, 9, made["image"]))
        self.call("put", "/api/books/BOOK001", self.admin, {**BOOK, "image": "/images/books/book001.jpg"}, 200)
        self.call("put", "/api/books/NOPE1", self.admin, BOOK, 404)
        self.call("delete", "/api/books/BOOK005", c, status=403)
        self.call("delete", "/api/books/BOOK005", self.admin, status=200)
        self.call("get", "/api/books/BOOK005", status=404)


class CartTests(Base):
    def test_delivery_rule_limits_and_buy_now(self):
        c = self.customer()
        cart = self.call("post", "/api/cart/items", c, {"bookId": "BOOK003"}, 201).json()["cart"]
        self.assertEqual((cart["subtotal"], cart["deliveryCharge"], cart["total"]), (450, 100, 550))
        cart = self.call("post", "/api/cart/items", c, {"bookId": "BOOK003", "quantity": 2}, 201).json()["cart"]
        self.assertEqual((cart["subtotal"], cart["deliveryCharge"]), (1350, 0))
        self.call("post", "/api/cart/items", c, {"bookId": "BOOK004", "quantity": 2}, 409)
        self.call("post", "/api/cart/items", c, {"bookId": "NOPE"}, 404)
        self.call("post", "/api/cart/items", c, {"bookId": "BOOK001", "quantity": 0}, 400)
        clamped = self.call("put", "/api/cart/items/BOOK003", c, {"quantity": 999}, 200).json()
        self.assertTrue(clamped["notice"])
        self.assertEqual(clamped["cart"]["items"][0]["quantity"], 10)
        self.call("put", "/api/cart/items/BOOK001", c, {"quantity": 1}, 404)
        cart = self.call("post", "/api/cart/buy-now", c, {"bookId": "BOOK001", "quantity": 2}, 201).json()["cart"]
        self.assertEqual([i["id"] for i in cart["items"]], ["BOOK001"])
        self.assertEqual(cart["deliveryCharge"], 0)  # exactly Rs.1000
        self.call("delete", "/api/cart/items/BOOK001", c, status=200)
        self.call("post", "/api/cart/validate", c, status=409)

    def test_cart_self_heals(self):
        c = self.customer()
        self.call("post", "/api/cart/items", c, {"bookId": "BOOK001", "quantity": 4}, 201)
        Book.objects.filter(pk="BOOK001").update(stock=2)
        cart = self.call("get", "/api/cart", c, status=200).json()["cart"]
        self.assertTrue(cart["adjusted"])
        self.assertEqual(cart["items"][0]["quantity"], 2)
        self.call("post", "/api/cart/validate", c, status=200)


class OrderTests(Base):
    def test_checkout(self):
        c = self.customer()
        self.call("post", "/api/orders", c, {"delivery": DELIVERY}, 400)
        self.call("post", "/api/cart/items", c, {"bookId": "BOOK001"}, 201)
        self.call("post", "/api/orders", c, {"delivery": {**DELIVERY, "phone": "abc"}}, 400)
        order = self.call("post", "/api/orders", c, {"delivery": DELIVERY, "total": 1}, 201).json()["order"]
        self.assertRegex(order["orderId"], r"^FL-\d{8}-[A-Z0-9]{5}$")
        self.assertEqual((order["subtotal"], order["deliveryCharge"], order["total"], order["paymentStatus"]),
                         (500, 100, 600, "Pending"))
        self.assertEqual(self.stock("BOOK001"), 19)
        self.assertFalse(CartItem.objects.exists())
        self.assertEqual(len(self.call("get", "/api/orders", c).json()["orders"][0]["items"]), 1)
        other = self.customer()
        for suffix in ["", "/receipt", "/payment"]:
            self.call("get", f"/api/orders/{order['orderId']}{suffix}", other, status=404)
        self.call("post", f"/api/orders/{order['orderId']}/cancel", other, status=404)

    def test_payment_verification_receipt_and_tracking(self):
        c = self.customer()
        order = self.order(c, "BOOK002", 2)
        url, status_url = f"/api/orders/{order['orderId']}", f"/api/admin/orders/{order['orderId']}/status"
        info = self.call("get", url + "/payment", c, status=200).json()
        self.assertTrue(info["qr"]["imageUrl"].startswith("data:image/png;base64,"))
        proof = self.call("post", url + "/payment", c, {"transactionId": "BANK-777-ABC", "note": "paid"}, 200).json()
        self.assertEqual(proof["payment"]["status"], "Pending")
        self.assertIsNone(self.call("get", url + "/receipt", c).json()["receipt"]["receiptNumber"])
        other = self.customer()
        second = self.order(other, "BOOK003")
        self.call("post", f"/api/orders/{second['orderId']}/payment", other, {"transactionId": "bank-777-abc"}, 409)
        self.call("patch", status_url, self.admin, {"status": "Shipped"}, 409)
        self.call("post", f"/api/admin/payments/{order['paymentReference']}/verify", c,
                  {"transactionId": "BANK-777-ABC", "amountReceived": 1300}, 403)
        self.verify(order, amount=1000, status=409)
        self.assertEqual(self.verify(order, "BANK-777-ABC").json()["payment"]["status"], "Paid")
        self.verify(order, status=409)
        self.call("post", url + "/cancel", c, status=409)
        receipt = self.call("get", url + "/receipt", c).json()["receipt"]
        self.assertTrue(receipt["isPaid"])
        self.assertRegex(receipt["receiptNumber"], r"^RCT-\d{8}-[A-Z0-9]{5}$")
        self.assertEqual(receipt["items"][0]["lineTotal"], 1300)
        self.call("patch", status_url, self.admin, {"status": "Teleported"}, 400)
        self.call("patch", status_url, self.admin, {"status": "Shipped", "note": "Courier"}, 200)
        self.call("patch", status_url, self.admin, {"status": "Processing"}, 409)
        self.call("patch", status_url, self.admin, {"status": "Out for Delivery"}, 200)
        self.call("patch", status_url, self.admin, {"status": "Delivered"}, 200)
        history = self.call("get", url, c).json()["order"]["history"]
        self.assertEqual([h["status"] for h in history],
                         ["Processing", "Processing", "Shipped", "Out for Delivery", "Delivered"])

    def test_rejection_and_cancellation_restore_stock(self):
        c = self.customer()
        order = self.order(c, "BOOK001", 3)
        reject = f"/api/admin/payments/{order['paymentReference']}/reject"
        self.call("post", reject, self.admin, {"note": ""}, 400)
        self.assertEqual(self.call("post", reject, self.admin, {"note": "Not found"}, 200).json()["payment"]["status"], "Failed")
        self.assertEqual(self.stock("BOOK001"), 20)
        self.call("post", reject, self.admin, {"note": "again"}, 409)
        self.assertEqual(self.stock("BOOK001"), 20)  # not restored twice
        self.verify(order, status=409)
        second = self.order(c, "BOOK001", 2)
        done = self.call("post", f"/api/orders/{second['orderId']}/cancel", c, status=200).json()["order"]
        self.assertEqual((done["orderStatus"], done["paymentStatus"]), ("Cancelled", "Failed"))
        self.assertEqual(self.stock("BOOK001"), 20)

    def test_history_survives_book_deletion(self):
        c = self.customer()
        order = self.order(c, "BOOK002", 2)
        self.call("delete", "/api/books/BOOK002", self.admin, status=200)
        kept = self.call("get", f"/api/orders/{order['orderId']}", c).json()["order"]
        self.assertEqual((kept["items"][0]["name"], kept["items"][0]["bookId"]), ("Beta Invest", None))


@override_settings(RATE_LIMITS_ENABLED=False)
class ConcurrencyTests(TransactionTestCase):
    """Real parallel database connections."""

    def test_last_copy_is_sold_once(self):
        Book.objects.create(id="BOOK001", name="Last", author="A", genre="G", price=900, stock=1)
        tokens = []
        for i in range(4):
            user = User.objects.create_user(f"r{i}@test.local", PASSWORD, name=f"Racer {i}")
            CartItem.objects.create(user=user, book_id="BOOK001", quantity=1)
            tokens.append(issue_tokens(user)["token"])
        barrier, results = threading.Barrier(len(tokens)), []

        def buy(token):
            client = APIClient()
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
            barrier.wait()
            try:
                results.append(client.post("/api/orders", {"delivery": DELIVERY}, format="json").status_code)
            finally:
                connections.close_all()

        threads = [threading.Thread(target=buy, args=(t,)) for t in tokens]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(sorted(results), [201, 409, 409, 409])
        self.assertEqual(Book.objects.get(pk="BOOK001").stock, 0)
        self.assertEqual(Order.objects.count(), 1)
