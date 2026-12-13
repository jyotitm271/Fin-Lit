import os

from django.core.management.base import BaseCommand, CommandError

from accounts.models import User


class Command(BaseCommand):
    help = "Create the administrator from ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD."

    def add_arguments(self, parser):
        parser.add_argument("--reset-password", action="store_true")

    def handle(self, *args, **options):
        name = os.environ.get("ADMIN_NAME", "Administrator")
        email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
        password = os.environ.get("ADMIN_PASSWORD", "")
        if not email or not password:
            raise CommandError("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first.")
        if len(password) < 10 or len(password.encode()) > 72 or not any(c.isalpha() for c in password) \
                or not any(c.isdigit() for c in password):
            raise CommandError("ADMIN_PASSWORD must be 10-72 characters and contain letters and numbers.")
        user = User.objects.filter(email=email).first()
        if not user:
            User.objects.create_user(email, password, name=name, role="admin")
            self.stdout.write(f"Admin account created ({email}).")
        elif user.role != "admin":
            raise CommandError(f"{email} already exists as a customer. Use a different ADMIN_EMAIL.")
        elif options["reset_password"]:
            user.set_password(password)
            user.name, user.failed_login_attempts, user.locked_until = name, 0, None
            user.save()
            self.stdout.write("Admin password updated.")
        else:
            self.stdout.write("Admin already exists (use --reset-password to change the password).")
