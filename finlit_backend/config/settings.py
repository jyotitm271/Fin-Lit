import os
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_env(path):
    """Minimal .env reader. Real environment variables always win."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_env(BASE_DIR / ".env")


def env(name, default=""):
    return os.environ.get(name, default)


def env_int(name, default):
    try:
        return int(env(name, default))
    except ValueError:
        return default


def env_list(name, default):
    return [v.strip() for v in env(name, default).split(",") if v.strip()]


DEBUG = env("DEBUG", "false").lower() == "true"
SECRET_KEY = env("DJANGO_SECRET_KEY")
if len(SECRET_KEY) < 32:
    raise ImproperlyConfigured(
        "DJANGO_SECRET_KEY is missing or shorter than 32 characters. Generate one with: "
        'python -c "import secrets; print(secrets.token_urlsafe(48))"'
    )
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "drf_spectacular",
    "core",
    "accounts",
    "bookstore",
    "cart",
    "orders",
    "payments",
    "financial_knowledge",
    "grievances",
    "dashboard",
    "reports",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "core.middleware.ApiMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"
APPEND_SLASH = False  # the React app calls paths without a trailing slash
TEMPLATES = [{"BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True}]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "HOST": env("DB_HOST", "localhost"),
        "PORT": env("DB_PORT", "5432"),
        "NAME": env("DB_NAME", "finlit_db"),
        "USER": env("DB_USER", "finlit"),
        "PASSWORD": env("DB_PASSWORD"),
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AUTH_USER_MODEL = "accounts.User"
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
    # verifies passwords migrated from the Node app; upgraded to PBKDF2 at next login
    "accounts.hashers.LegacyBCryptHasher",
]

# Stored in UTC; business days (ids, reports) use Nepal time.
USE_TZ = True
TIME_ZONE = "Asia/Kathmandu"

CORS_ALLOWED_ORIGINS = env_list("CLIENT_ORIGIN", "http://localhost:5173")
CORS_URLS_REGEX = r"^/(api|media)/.*$"
CORS_ALLOW_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
CORS_ALLOW_HEADERS = ["content-type", "authorization"]
CORS_PREFLIGHT_MAX_AGE = 600

MEDIA_URL = "/media/"
MEDIA_ROOT = Path(env("MEDIA_ROOT") or BASE_DIR / "media")
MEDIA_PUBLIC_BASE = env("MEDIA_PUBLIC_BASE").rstrip("/")
DATA_UPLOAD_MAX_MEMORY_SIZE = 1024 * 1024

TRUST_PROXY = env("TRUST_PROXY", "false").lower() == "true"
if TRUST_PROXY:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# Set HTTPS_ONLY=true in production (behind TLS): redirects to https and enables HSTS.
# CSRF middleware is intentionally absent: the API uses Authorization headers, never cookies.
if env("HTTPS_ONLY", "false").lower() == "true":
    SECURE_SSL_REDIRECT = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["accounts.authentication.SessionJWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_THROTTLE_CLASSES": ["core.throttles.ApiThrottle"],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "EXCEPTION_HANDLER": "core.errors.exception_handler",
    "NUM_PROXIES": 1 if TRUST_PROXY else 0,
}
RATE_LIMITS_ENABLED = env("RATE_LIMITS_ENABLED", "true").lower() == "true"

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=env_int("ACCESS_TOKEN_MINUTES", 30)),
    # absolute session length, like the previous 8h token
    "REFRESH_TOKEN_LIFETIME": timedelta(minutes=env_int("SESSION_MINUTES", 480)),
    "ROTATE_REFRESH_TOKENS": False,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

SPECTACULAR_SETTINGS = {"TITLE": "FinLit API", "VERSION": "2.0.0", "SERVE_INCLUDE_SCHEMA": False}

STORE = {
    "delivery_charge": env_int("DELIVERY_CHARGE", 100),
    "free_delivery_threshold": env_int("FREE_DELIVERY_THRESHOLD", 1000),
    "max_qty_per_book": env_int("MAX_QTY_PER_BOOK", 10),
    "low_stock_threshold": env_int("LOW_STOCK_THRESHOLD", 5),
    "merchant_name": env("MERCHANT_NAME", "FinLit Bookstore"),
    "merchant_qr_image": env("MERCHANT_QR_IMAGE"),
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "loggers": {"finlit": {"handlers": ["console"], "level": "INFO"}},
}
