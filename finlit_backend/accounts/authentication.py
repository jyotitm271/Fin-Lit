from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken

from .models import User


def session_revoked(sid):
    return not sid or BlacklistedToken.objects.filter(token__jti=sid).exists()


class SessionJWTAuthentication(JWTAuthentication):
    """JWT signature + expiry, session not logged out, user still active.
    The role is always read from the database."""

    def authenticate(self, request):
        header = self.get_header(request)
        raw = self.get_raw_token(header) if header else None
        if raw is None:
            return None
        try:
            token = self.get_validated_token(raw)
        except (InvalidToken, TokenError):
            raise AuthenticationFailed("Your session has expired. Please log in again.")
        if session_revoked(token.get("sid")):
            raise AuthenticationFailed("Your session has ended. Please log in again.")
        user = User.objects.filter(pk=token.get("user_id"), is_active=True).first()
        if user is None:
            raise AuthenticationFailed("This account is no longer active.")
        return user, token


from drf_spectacular.extensions import OpenApiAuthenticationExtension  # noqa: E402


class SessionJWTScheme(OpenApiAuthenticationExtension):
    target_class = "accounts.authentication.SessionJWTAuthentication"
    name = "bearerAuth"

    def get_security_definition(self, auto_schema):
        return {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}
