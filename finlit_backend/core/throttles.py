from django.conf import settings
from rest_framework.throttling import SimpleRateThrottle


class _WindowThrottle(SimpleRateThrottle):
    """N requests per window per client address (same limits as the Express app).

    Counters live in Django's cache. The default cache is per process: configure a
    shared cache (e.g. Redis) when running several workers.
    """

    limit, window = 600, 15 * 60

    def get_rate(self):
        return "custom"

    def parse_rate(self, rate):
        return self.limit, self.window

    def get_cache_key(self, request, view):
        return f"throttle:{self.scope}:{self.get_ident(request)}"

    def allow_request(self, request, view):
        return not settings.RATE_LIMITS_ENABLED or super().allow_request(request, view)


class ApiThrottle(_WindowThrottle):
    scope = "api"


class AuthThrottle(_WindowThrottle):
    scope, limit = "auth", 30


class WriteThrottle(_WindowThrottle):
    scope, limit, window = "write", 60, 10 * 60
