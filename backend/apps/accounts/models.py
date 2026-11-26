"""User accounts (docs/features/09-accounts.md).

Only the email is required; we collect nothing else we do not need (POPIA).
"""

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.contrib.gis.db import models as gis_models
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

    email = models.EmailField(max_length=254, unique=True)
    display_name = models.CharField(max_length=50, blank=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.USER)
    is_active = models.BooleanField(default=True)
    # Can log into Django's developer admin (dev only). Not the same as `role`.
    is_staff = models.BooleanField(default=False)
    email_verified_at = models.DateTimeField(null=True, blank=True)
    mfa_enabled = models.BooleanField(default=False)
    # Authenticator-app secret, encrypted with a key derived from SECRET_KEY (services/mfa.py).
    mfa_secret_encrypted = models.TextField(blank=True)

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


class UserSession(UUIDModel):
    """One signed-in device, so people can see their sessions and log others out.

    Only a SHA-256 of the session key is stored: a database leak can't be used to
    hijack anyone's session. The IP is truncated (e.g. "196.21.x.x").
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sessions"
    )
    session_key_hash = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_seen_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)
    user_agent_summary = models.CharField(max_length=80, blank=True)
    ip_prefix = models.CharField(max_length=40, blank=True)

    class Meta:
        db_table = "user_sessions"
        ordering = ["-last_seen_at"]


class MfaRecoveryCode(UUIDModel):
    """Single-use codes for staff who lose their phone. Stored hashed."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="recovery_codes"
    )
    code_hash = models.CharField(max_length=64)
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "mfa_recovery_codes"


class SavedPlace(UUIDModel, TimeStampedModel):
    """A place or destination a passenger saved on purpose (D10)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_places"
    )
    label = models.CharField(max_length=60)
    place = models.ForeignKey(
        "places.TransportPlace", on_delete=models.CASCADE, null=True, blank=True, related_name="+"
    )
    area = models.ForeignKey(
        "geo.Area", on_delete=models.CASCADE, null=True, blank=True, related_name="+"
    )
    location = gis_models.PointField(geography=True, srid=4326, null=True, blank=True)

    class Meta:
        db_table = "saved_places"
        ordering = ["label"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(place__isnull=False)
                | models.Q(area__isnull=False)
                | models.Q(location__isnull=False),
                name="saved_place_has_a_target",
            )
        ]
