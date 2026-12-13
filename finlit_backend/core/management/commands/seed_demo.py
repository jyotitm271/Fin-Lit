from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from cart import services as cart
from grievances.models import Grievance
from orders import services as orders
from payments import services as payments

PASSWORD = "Demo@12345"


class Command(BaseCommand):
    help = "OPTIONAL demo customers, orders and complaints. Development only (DEBUG=true)."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Refusing to add demo data when DEBUG is off.")
        admin = User.objects.filter(role="admin").first()
        if not admin:
            raise CommandError("Create the admin first: python manage.py create_admin")
        if User.objects.filter(email__endswith="@demo.finlit").exists():
            self.stdout.write("Demo data already present. Nothing to do.")
            return
        people = {}
        for key, name, phone in [("sita", "Sita Sharma", "9841000001"), ("ram", "Ram Thapa", "9841000002"),
                                 ("maya", "Maya Gurung", "9841000003")]:
            people[key] = User.objects.create_user(f"{key}@demo.finlit", PASSWORD, name=name, phone=phone)

        def buy(key, items, address):
            user = people[key]
            cart.clear_cart(user)
            for book_id, qty in items:
                cart.add_item(user, book_id, qty)
            return orders.place_order(user, {"fullName": user.name, "phone": user.phone, "address": address,
                                             "city": "Kathmandu", "notes": ""})

        def verify(order, txn):
            payments.verify_payment(admin, order["paymentReference"], txn, order["total"], "Demo: matched in statement")

        def ship(order, *statuses):
            for status in statuses:
                orders.update_delivery_status(admin, order["orderId"], status, "")

        first = buy("sita", [("BOOK001", 1), ("BOOK003", 2)], "Lazimpat 5")
        payments.submit_payment(people["sita"], first["orderId"], "DEMO-TXN-1001", "")
        verify(first, "DEMO-TXN-1001")
        ship(first, "Shipped", "Out for Delivery", "Delivered")
        o = buy("ram", [("BOOK006", 1), ("BOOK002", 1)], "Patan Dhoka 12")
        verify(o, "DEMO-TXN-1002")
        ship(o, "Shipped")
        verify(buy("maya", [("BOOK004", 1)], "Bhaisepati 3"), "DEMO-TXN-1003")
        o = buy("sita", [("BOOK005", 2)], "Lazimpat 5")
        payments.submit_payment(people["sita"], o["orderId"], "DEMO-TXN-1004", "Paid via mobile banking")
        buy("ram", [("BOOK008", 1)], "Patan Dhoka 12")
        o = buy("maya", [("BOOK007", 1)], "Bhaisepati 3")
        payments.reject_payment(admin, o["paymentReference"], "Demo: transaction not found")

        Grievance.objects.create(
            grievance_id="GRV-DEMO-AAAA1", user=people["sita"], order_id=people["sita"].orders.order_by("id")[0].id,
            category="Delivery", subject="Parcel arrived late",
            message="My order arrived two days after the promised date.", status="Resolved",
            admin_response="Sorry for the delay. We have noted it with our courier.", responded_by=admin,
            responded_at=timezone.now())
        Grievance.objects.create(
            grievance_id="GRV-DEMO-BBBB2", user=people["ram"], category="Payment", subject="Payment not confirmed",
            message="I paid through my bank app but the order still shows pending.")
        self.stdout.write(f"Demo data added. sita@ / ram@ / maya@demo.finlit, password {PASSWORD}")
