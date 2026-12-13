from rest_framework import serializers

from core.fields import Text, pattern
from core.utils import iso

PHONE_RE = r"\+?[0-9][0-9\s-]{6,18}"


def phone_field():
    return serializers.CharField(
        max_length=25,
        validators=[pattern(PHONE_RE, "Please enter a valid phone number (digits, spaces or dashes).")],
        error_messages={"required": "Phone number is required.", "blank": "Phone number is required.",
                        "null": "Phone number is required."},
    )


def email_field():
    return serializers.EmailField(
        max_length=150,
        error_messages={"required": "Email is required.", "blank": "Email is required.", "null": "Email is required.",
                        "invalid": "Please enter a valid email address.", "max_length": "Email is too long."},
    )


def validate_new_password(value):
    problems = []
    if len(value) < 8:
        problems.append("Password must be at least 8 characters.")
    # bcrypt (migrated accounts) only reads 72 bytes
    if len(value.encode()) > 72:
        problems.append("Password must be at most 72 characters.")
    if not any(c.isascii() and c.isalpha() for c in value):
        problems.append("Password must contain at least one letter.")
    if not any(c.isdigit() for c in value):
        problems.append("Password must contain at least one number.")
    if problems:
        raise serializers.ValidationError(problems)


class RegisterSerializer(serializers.Serializer):
    name = Text("Name", 2, 100)
    email = email_field()
    phone = phone_field()
    password = serializers.CharField(
        trim_whitespace=False, validators=[validate_new_password],
        error_messages={"required": "Password is required.", "blank": "Password is required."})

    def validate_email(self, value):
        return value.lower()


class LoginSerializer(serializers.Serializer):
    email = email_field()
    password = serializers.CharField(
        trim_whitespace=False, max_length=200,
        error_messages={"required": "Password is required.", "blank": "Password is required."})

    def validate_email(self, value):
        return value.lower()


def user_data(user):
    return {"id": user.id, "name": user.name, "email": user.email, "phone": user.phone or "",
            "role": user.role, "registeredDate": iso(user.created_at)}
