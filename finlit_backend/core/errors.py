"""Every error leaves the API as {"message": ..., "errors"?: [...], "issues"?: [...]}."""
import logging

from django.db import IntegrityError
from rest_framework import exceptions
from rest_framework.response import Response
from rest_framework.views import set_rollback

log = logging.getLogger("finlit")


class ApiError(Exception):
    def __init__(self, status, message, **extra):
        super().__init__(message)
        self.status, self.message, self.extra = status, message, extra


def bad_request(message, **extra):
    return ApiError(400, message, **extra)


def not_found(message="Not found."):
    return ApiError(404, message)


def conflict(message, **extra):
    return ApiError(409, message, **extra)


def _flatten(detail, prefix=""):
    if isinstance(detail, dict):
        for key, value in detail.items():
            name = prefix if key == "non_field_errors" else f"{prefix}.{key}".strip(".")
            yield from _flatten(value, name)
    elif isinstance(detail, list):
        for value in detail:
            yield from _flatten(value, prefix)
    else:
        yield {"field": prefix or "body", "message": str(detail)}


def exception_handler(exc, context):
    set_rollback()
    headers = {}
    if isinstance(exc, ApiError):
        return Response({"message": exc.message, **exc.extra}, status=exc.status)
    if isinstance(exc, exceptions.ValidationError):
        errors = list(_flatten(exc.detail))
        return Response({"message": errors[0]["message"], "errors": errors}, status=400)
    if isinstance(exc, exceptions.ParseError):
        return Response({"message": "Malformed JSON in request body."}, status=400)
    if isinstance(exc, exceptions.APIException):
        status = exc.status_code
        if isinstance(exc, exceptions.NotAuthenticated):
            message = "Please log in to continue."
        elif isinstance(exc, exceptions.Throttled):
            message = "Too many requests. Please wait a few minutes and try again."
            headers["Retry-After"] = str(int(exc.wait or 60))
        elif isinstance(exc, exceptions.PermissionDenied):
            message = "You do not have permission to access this resource."
        else:
            detail = exc.detail
            if isinstance(detail, dict):  # Simple JWT errors
                detail = detail.get("detail", "Request failed.")
            message = str(detail)
        if getattr(exc, "auth_header", None):
            headers["WWW-Authenticate"] = exc.auth_header
        return Response({"message": message}, status=status, headers=headers)
    if isinstance(exc, IntegrityError):
        log.warning("Integrity error: %s", exc)
        return Response({"message": "That record already exists."}, status=409)
    request = context.get("request")
    log.error("Unhandled error on %s %s", getattr(request, "method", "?"), getattr(request, "path", "?"), exc_info=exc)
    return Response({"message": "Something went wrong on the server. Please try again."}, status=500)
