"""User accounts.

Django needs the custom user model to exist before the very first migration, so
it is created now. Login, MFA, sessions and password reset arrive in Phase 2
step 3 (docs/features/09-accounts.md).
"""

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.db.models.functions import Lower

from apps.core.models import SoftDeleteModel, TimeStampedModel, UUIDModel


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email, password, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")
        user = self.model(email=self.normalize_email(email).lower(), **extra_fields)
        user.set_password(password)  # None -> unusable password
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", User.Role.ADMIN)
        return self._create_user(email, password, **extra_fields)

    def get_by_natural_key(self, username):
        return self.get(email__iexact=username)


class User(UUIDModel, TimeStampedModel, SoftDeleteModel, AbstractBaseUser, PermissionsMixin):
    class Role(models.TextChoices):
        USER = "user", "Passenger"
        MODERATOR = "moderator", "Moderator"
        ADMIN = "admin", "Administrator"

    # Only the email is required. We collect nothing else we do not need (POPIA).
    email = models.EmailField(max_length=254, unique=True)
    display_name = models.CharField(max_length=50, blank=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.USER)
    is_active = models.BooleanField(default=True)
    # Can log into Django's developer admin (dev only). Not the same as `role`.
    is_staff = models.BooleanField(default=False)
    email_verified_at = models.DateTimeField(null=True, blank=True)
    mfa_enabled = models.BooleanField(default=False)

    objects = UserManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = []

    class Meta:
        db_table = "users"
        constraints = [
            # "Thabo@x.com" and "thabo@x.com" are the same account.
            models.UniqueConstraint(Lower("email"), name="users_email_ci_unique"),
        ]

    def __str__(self):
        return self.email

    def save(self, *args, **kwargs):
        self.email = self.email.lower()
        super().save(*args, **kwargs)

    @property
    def is_staff_role(self):
        """Moderator or admin: must use MFA and gets the admin dashboard."""
        return self.role in {self.Role.MODERATOR, self.Role.ADMIN}
