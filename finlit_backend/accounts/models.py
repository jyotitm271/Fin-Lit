
from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):

    def create_user(self, email, password=None, **extra):
        if not email:
            raise ValueError("Email is required")

        user = self.model(
            email=email.strip().lower(),
            **extra
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("role", "admin")
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        extra.setdefault("is_active", True)

        if extra.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True")

        if extra.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True")

        return self.create_user(email, password, **extra)


class User(AbstractBaseUser):

    class Role(models.TextChoices):
        CUSTOMER = "customer"
        ADMIN = "admin"

    password = models.CharField(
        max_length=256,
        db_column="password_hash"
    )

    last_login = models.DateTimeField(
        null=True,
        blank=True,
        db_column="last_login_at"
    )

    name = models.CharField(max_length=100)
    email = models.EmailField(max_length=150, unique=True)
    phone = models.CharField(max_length=25, null=True, blank=True)

    role = models.CharField(
        max_length=10,
        choices=Role.choices,
        default=Role.CUSTOMER,
        db_index=True
    )

    is_active = models.BooleanField(default=True)

    # Django administration access
    is_staff = models.BooleanField(default=False)

    # Full Django permissions
    is_superuser = models.BooleanField(default=False)

    failed_login_attempts = models.PositiveIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["name"]

    objects = UserManager()

    class Meta:
        db_table = "users"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    role__in=["customer", "admin"]
                ),
                name="chk_users_role"
            )
        ]

    def has_perm(self, perm, obj=None):
        return self.is_active and self.is_superuser

    def has_module_perms(self, app_label):
        return self.is_active and self.is_superuser
