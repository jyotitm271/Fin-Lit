"""Serializer fields with the exact validation messages of the previous API."""
import re

from rest_framework import serializers


def Text(label, minimum=0, maximum=None, optional=False, default="", **kwargs):
    messages = {
        "required": f"{label} is required.",
        "null": f"{label} is required.",
        "blank": f"{label} must be at least {minimum} characters.",
        "invalid": f"{label} must be text.",
        "min_length": f"{label} must be at least {minimum} characters.",
        "max_length": f"{label} must be at most {maximum} characters.",
    }
    if optional:
        kwargs.update(required=False, allow_blank=True, allow_null=True, default=default)
    return serializers.CharField(
        min_length=None if optional else (minimum or None), max_length=maximum, error_messages=messages, **kwargs
    )


def pattern(regex, message):
    compiled = re.compile(regex)

    def validator(value):
        if value and not compiled.fullmatch(value):
            raise serializers.ValidationError(message)

    return validator


def check_param(value, regex, message, field):
    if not re.fullmatch(regex, value or ""):
        raise serializers.ValidationError({field: message})
    return value


def validated(serializer_class, data):
    serializer = serializer_class(data=data if isinstance(data, dict) else {})
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data
