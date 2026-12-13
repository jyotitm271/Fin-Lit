from django.contrib.auth.hashers import make_password
from django.test import override_settings

from accounts.models import User

from .base import ADMIN_PASSWORD, PASSWORD, Base


class AccountTests(Base):
    def test_register_validation_duplicate_and_hashing(self):
        bad = self.call("post", "/api/auth/register",
                        data={"name": "A", "email": "nope", "phone": "x", "password": "short"}, status=400).json()
        self.assertGreaterEqual(len(bad["errors"]), 4)
        self.assertEqual(bad["message"], "Name must be at least 2 characters.")
        c = self.customer()
        self.assertNotIn("password", str(c.tokens))
        self.assertTrue(User.objects.get(email=c.email).password.startswith("pbkdf2_"))
        self.call("post", "/api/auth/register",
                  data={"name": "Dup", "email": c.email.upper(), "phone": "9800000000", "password": PASSWORD}, status=409)

    def test_roles_are_separated_and_errors_generic(self):
        c = self.customer()
        wrong = self.call("post", "/api/auth/login", data={"email": c.email, "password": "Wrong123x"}, status=401).json()
        ghost = self.call("post", "/api/auth/login", data={"email": "g@test.local", "password": "Wrong123x"}, status=401).json()
        self.assertEqual(wrong, ghost)
        self.call("post", "/api/auth/login", data={"email": "admin@test.local", "password": ADMIN_PASSWORD}, status=403)
        self.call("post", "/api/auth/admin/login", data={"email": c.email, "password": PASSWORD}, status=403)

    def test_lockout(self):
        c = self.customer()
        for _ in range(5):
            self.call("post", "/api/auth/login", data={"email": c.email, "password": "Bad-password1"}, status=401)
        self.call("post", "/api/auth/login", data={"email": c.email, "password": PASSWORD}, status=429)

    def test_refresh_and_logout_revoke_the_whole_session(self):
        c = self.customer()
        refresh = c.tokens["refresh"]
        token = self.call("post", "/api/auth/refresh", data={"refresh": refresh}, status=200).json()["token"]
        self.call("get", "/api/auth/me", self.client_for(token), status=200)
        self.call("post", "/api/auth/logout", c, status=200)
        self.call("get", "/api/auth/me", c, status=401)
        self.call("get", "/api/auth/me", self.client_for(token), status=401)
        self.call("post", "/api/auth/refresh", data={"refresh": refresh}, status=401)

    def test_logout_with_only_the_refresh_token(self):
        c = self.customer()
        stale = self.client_for("expired.or.garbage")
        self.call("post", "/api/auth/logout", stale, {"refresh": c.tokens["refresh"]}, 200)
        self.call("get", "/api/auth/me", c, status=401)
        self.call("post", "/api/auth/logout", status=401)

    def test_deactivated_user_is_cut_off(self):
        c = self.customer()
        User.objects.filter(email=c.email).update(is_active=False)
        self.call("get", "/api/cart", c, status=401)

    def test_migrated_bcrypt_password_works_and_is_upgraded(self):
        with override_settings(PASSWORD_HASHERS=["accounts.hashers.LegacyBCryptHasher"]):
            node_style = make_password("Old-Passw0rd")
        User.objects.create(email="old@test.local", name="Old", password=node_style)
        self.call("post", "/api/auth/login", data={"email": "old@test.local", "password": "x" * 150}, status=401)
        self.call("post", "/api/auth/login", data={"email": "old@test.local", "password": "Old-Passw0rd"}, status=200)
        self.assertTrue(User.objects.get(email="old@test.local").password.startswith("pbkdf2_"))

    def test_role_based_access(self):
        c = self.customer()
        for url in ["dashboard", "orders", "payments", "customers", "grievances", "reports/sales"]:
            self.call("get", f"/api/admin/{url}", c, status=403)
            self.call("get", f"/api/admin/{url}", status=401)
        self.call("get", "/api/cart", self.admin, status=403)
        self.call("get", "/api/orders", self.admin, status=403)

    @override_settings(RATE_LIMITS_ENABLED=True)
    def test_login_rate_limit(self):
        codes = [self.call("post", "/api/auth/login", data={"email": "x@test.local", "password": "a"}).status_code
                 for _ in range(32)]
        self.assertIn(429, codes)

    def test_http_basics(self):
        self.call("get", "/api/health", status=200)
        self.assertEqual(self.call("get", "/api/nope", status=404).json()["message"], "Route not found: GET /api/nope")
        bad = self.client.post("/api/auth/login", "{oops", content_type="application/json")
        self.assertEqual(bad.json()["message"], "Malformed JSON in request body.")
        big = self.client.post("/api/auth/login", "x" * (1024 * 1024 + 1), content_type="application/json")
        self.assertEqual(big.status_code, 413)
        ok = self.client.get("/api/health", HTTP_ORIGIN="http://localhost:5173")
        self.assertEqual(ok["Access-Control-Allow-Origin"], "http://localhost:5173")
        evil = self.client.get("/api/health", HTTP_ORIGIN="http://evil.example")
        self.assertNotIn("Access-Control-Allow-Origin", evil)
        self.assertEqual(ok["X-Content-Type-Options"], "nosniff")
        self.call("get", "/api/schema", status=200)
