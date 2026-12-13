from django.db import IntegrityError, transaction
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from core.errors import ApiError
from core.fields import validated
from core.throttles import ApiThrottle, AuthThrottle

from .authentication import SessionJWTAuthentication, session_revoked
from .models import User
from .serializers import LoginSerializer, RegisterSerializer, user_data
from .services import issue_tokens, revoke_session, sign_in

OBJ = OpenApiTypes.OBJECT


def public_post(request_serializer, throttle=True):
    def wrap(view):
        view = throttle_classes([ApiThrottle, AuthThrottle] if throttle else [ApiThrottle])(view)
        view = permission_classes([AllowAny])(view)
        view = authentication_classes([])(view)
        return extend_schema(request=request_serializer, responses=OBJ)(api_view(["POST"])(view))

    return wrap


@public_post(RegisterSerializer)
def register(request):
    data = validated(RegisterSerializer, request.data)
    duplicate = ApiError(409, "An account with this email already exists. Please log in.")
    if User.objects.filter(email=data["email"]).exists():
        raise duplicate
    try:
        with transaction.atomic():
            user = User.objects.create_user(data["email"], data["password"], name=data["name"], phone=data["phone"])
    except IntegrityError:
        raise duplicate
    return Response({"message": "Account created successfully.", **issue_tokens(user), "user": user_data(user)}, status=201)


def _login(request, role):
    data = validated(LoginSerializer, request.data)
    user = sign_in(data["email"], data["password"], role)
    return Response({"message": "Login successful.", **issue_tokens(user), "user": user_data(user)})


@public_post(LoginSerializer)
def login(request):
    return _login(request, "customer")


@public_post(LoginSerializer)
def admin_login(request):
    return _login(request, "admin")


def _refresh_token(request):
    raw = request.data.get("refresh") if isinstance(request.data, dict) else None
    if not raw:
        return None
    try:
        return RefreshToken(raw)  # rejects expired and blacklisted tokens
    except TokenError:
        return None


@public_post(OBJ, throttle=False)
def refresh(request):
    token = _refresh_token(request)
    if token is None or session_revoked(token.get("sid")) \
            or not User.objects.filter(pk=token.get("user_id"), is_active=True).exists():
        raise ApiError(401, "Your session has expired. Please log in again.")
    return Response({"token": str(token.access_token)})


@public_post(OBJ, throttle=False)
def logout(request):
    """Accepts the access token, the refresh token, or both (the access token may have expired)."""
    sids = set()
    token = _refresh_token(request)
    if token:
        sids.add(token.get("sid"))
    try:
        authenticated = SessionJWTAuthentication().authenticate(request)
        if authenticated:
            sids.add(authenticated[1].get("sid"))
    except Exception:
        if not sids:
            raise
    if not sids:
        raise ApiError(401, "Please log in to continue.")
    for sid in sids:
        revoke_session(sid)
    return Response({"message": "Logged out."})


@extend_schema(responses=OBJ)
@api_view(["GET"])
def me(request):
    return Response({"user": user_data(request.user)})
