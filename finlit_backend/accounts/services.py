import math
from datetime import timedelta

from django.contrib.auth.hashers import make_password
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from core.errors import ApiError

from .models import User

MAX_FAILED_ATTEMPTS = 5
LOCK_MINUTES = 15
GENERIC_LOGIN_ERROR = "Invalid email or password."


def issue_tokens(user):
    """`sid` ties the access token to its refresh token so logout revokes both."""
    refresh = RefreshToken.for_user(user)
    refresh["sid"] = refresh["jti"]
    refresh["role"] = user.role
    return {"token": str(refresh.access_token), "refresh": str(refresh)}


def revoke_session(sid):
    outstanding = OutstandingToken.objects.filter(jti=sid).first()
    if outstanding:
        BlacklistedToken.objects.get_or_create(token=outstanding)


def sign_in(email, password, expected_role):
    # The failed-attempt counter must be committed even when we then raise.
    with transaction.atomic():
        user = User.objects.select_for_update().filter(email=email).first()
        error = _check(user, password, expected_role)
    if error:
        raise error
    return user


def _check(user, password, expected_role):
    if user is None:
        make_password(password)  # same work as a real check, so timing does not reveal accounts
        return ApiError(401, GENERIC_LOGIN_ERROR)
    now = timezone.now()
    if user.locked_until and user.locked_until > now:
        minutes = max(1, math.ceil((user.locked_until - now).total_seconds() / 60))
        return ApiError(429, f"Too many failed attempts. Try again in {minutes} minute(s).")
    if not user.check_password(password):  # also upgrades migrated bcrypt hashes
        attempts = user.failed_login_attempts + 1
        if attempts >= MAX_FAILED_ATTEMPTS:
            user.failed_login_attempts, user.locked_until = 0, now + timedelta(minutes=LOCK_MINUTES)
        else:
            user.failed_login_attempts = attempts
        user.save(update_fields=["failed_login_attempts", "locked_until"])
        return ApiError(401, GENERIC_LOGIN_ERROR)
    if not user.is_active:
        return ApiError(403, "This account has been deactivated. Please contact support.")
    if user.role != expected_role:
        return ApiError(403, "Administrator accounts must sign in from the admin login page."
                        if expected_role == "customer" else "Admin access required.")
    user.failed_login_attempts, user.locked_until, user.last_login = 0, None, now
    user.save(update_fields=["failed_login_attempts", "locked_until", "last_login"])
    return None
