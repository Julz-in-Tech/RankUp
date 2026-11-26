"""Account rules: registration, login sessions, email verification, password reset,
deletion and data export (docs/features/09-accounts.md).

Messages never reveal whether an email address has an account (enumeration-safe).
"""

import hashlib
import ipaddress

from django.conf import settings
from django.contrib.auth import login, logout, password_validation
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework.throttling import BaseThrottle

from apps.accounts.models import SavedPlace, User, UserSession

VERIFY_SALT = "rankup.verify-email"
VERIFY_MAX_AGE_S = 3 * 24 * 60 * 60  # 3 days


def _hash(value):
    return hashlib.sha256(value.encode()).hexdigest()


def _frontend(path):
    return f"{settings.FRONTEND_URL.rstrip('/')}{path}"


def ip_prefix(request):
    """The first half of the IP only ("196.21.x.x").

    Enough to spot a strange login, not to locate anyone.
    """
    ident = BaseThrottle().get_ident(request) or ""
    try:
        ip = ipaddress.ip_address(ident)
    except ValueError:
        return ""
    if ip.version == 4:
        a, b, *_ = str(ip).split(".")
        return f"{a}.{b}.x.x"
    return str(ipaddress.ip_network(f"{ip}/48", strict=False).network_address) + "/48"


def user_agent_summary(request):
    """'Chrome on Android' style summary; the full user-agent string is not kept."""
    ua = request.META.get("HTTP_USER_AGENT", "")
    browser = next(
        (b for b in ("Edg", "Firefox", "SamsungBrowser", "Chrome", "Safari") if b in ua), "Browser"
    )
    browser = {"Edg": "Edge", "SamsungBrowser": "Samsung Internet"}.get(browser, browser)
    system = next(
        (s for s in ("Android", "iPhone", "iPad", "Windows", "Mac OS", "Linux") if s in ua), ""
    )
    system = {"Mac OS": "Mac"}.get(system, system)
    return f"{browser} on {system}" if system else browser


# --- Registration and email verification -------------------------------------------


def verification_token(user):
    return signing.dumps({"u": str(user.pk), "e": user.email}, salt=VERIFY_SALT)


def send_verification_email(user):
    link = _frontend(f"/account/verify?token={verification_token(user)}")
    send_mail(
        "Confirm your RankUp email address",
        f"Hello,\n\nConfirm your email address for RankUp by opening this link:\n{link}\n\n"
        "The link works for 3 days. If you didn't sign up for RankUp, you can ignore this email.\n",
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )


def register(*, email, password, display_name=""):
    """Create an account, or quietly email the owner if it already exists.

    The caller always returns the same response, so nobody can find out which
    email addresses have accounts.
    """
    email = User.objects.normalize_email(email).lower()
    existing = User.objects.filter(email__iexact=email).first()
    if existing:
        send_mail(
            "Someone tried to sign up with your email",
            "Hello,\n\nSomeone (maybe you) tried to create a RankUp account "
            "with this email address, "
            "but you already have one.\n\nIf you forgot your password, reset it here:\n"
            f"{_frontend('/account/forgot-password')}\n\n"
            "If this wasn't you, you can ignore this email.\n",
            settings.DEFAULT_FROM_EMAIL,
            [email],
        )
        return None
    candidate = User(email=email, display_name=display_name)
    password_validation.validate_password(password, user=candidate)
    user = User.objects.create_user(email=email, password=password, display_name=display_name)
    send_verification_email(user)
    return user


def verify_email(token):
    try:
        data = signing.loads(token, salt=VERIFY_SALT, max_age=VERIFY_MAX_AGE_S)
    except signing.BadSignature as exc:
        raise ValidationError("This link is invalid or has expired. Ask for a new one.") from exc
    user = User.objects.filter(pk=data.get("u"), email=data.get("e"), is_active=True).first()
    if user is None:
        raise ValidationError("This link is invalid or has expired. Ask for a new one.")
    if user.email_verified_at is None:
        user.email_verified_at = timezone.now()
        user.save(update_fields=["email_verified_at", "updated_at"])
    return user


# --- Sessions -----------------------------------------------------------------------


def start_session(request, user):
    """Log in (rotates the session ID) and record the device."""
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    request.session["mfa_verified"] = False
    if user.is_staff_role:
        # Staff: short sessions (30 min idle is enforced by the middleware, 8 h absolute here).
        request.session.set_expiry(settings.STAFF_SESSION_ABSOLUTE_S)
    request.session.save()
    UserSession.objects.create(
        user=user,
        session_key_hash=_hash(request.session.session_key),
        last_seen_at=timezone.now(),
        user_agent_summary=user_agent_summary(request),
        ip_prefix=ip_prefix(request),
    )


def current_session(request):
    key = request.session.session_key
    return UserSession.objects.filter(session_key_hash=_hash(key)).first() if key else None


def rotate_session(request):
    """New session ID at a privilege change (e.g. after two-step verification).

    The device record follows the new ID, otherwise the session-tracking middleware
    would no longer recognise this session and sign the person out.
    """
    tracked = current_session(request)
    request.session.cycle_key()
    if tracked:
        tracked.session_key_hash = _hash(request.session.session_key)
        tracked.save(update_fields=["session_key_hash"])


def end_session(request):
    tracked = current_session(request)
    if tracked and tracked.revoked_at is None:
        tracked.revoked_at = timezone.now()
        tracked.save(update_fields=["revoked_at"])
    logout(request)


def revoke_sessions(user, *, except_session=None):
    qs = UserSession.objects.filter(user=user, revoked_at__isnull=True)
    if except_session is not None:
        qs = qs.exclude(pk=except_session.pk)
    return qs.update(revoked_at=timezone.now())


# --- Password reset -----------------------------------------------------------------


def request_password_reset(email):
    """Email a reset link if the account exists. Callers always answer the same way."""
    user = User.objects.filter(email__iexact=email.strip(), is_active=True).first()
    if user is None or not user.has_usable_password():
        return
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    link = _frontend(f"/account/reset-password?uid={uid}&token={token}")
    send_mail(
        "Reset your RankUp password",
        f"Hello,\n\nUse this link to choose a new RankUp password:\n{link}\n\n"
        "The link works for 30 minutes and only once. "
        "If you didn't ask for this, ignore this email: "
        "your password stays the same.\n",
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )


@transaction.atomic
def confirm_password_reset(*, uid, token, new_password):
    """Set a new password and log the account out everywhere.

    Django's reset tokens are tied to the current password hash and last login,
    so a token stops working as soon as it has been used once, and after 30 minutes.
    """
    try:
        user = User.objects.get(pk=force_str(urlsafe_base64_decode(uid)), is_active=True)
    except (User.DoesNotExist, ValueError, TypeError, OverflowError, ValidationError):
        user = None
    if user is None or not default_token_generator.check_token(user, token):
        raise ValidationError("This reset link is invalid or has expired. Ask for a new one.")
    try:
        password_validation.validate_password(new_password, user=user)
    except ValidationError as exc:
        raise ValidationError({"new_password": exc.messages}) from exc
    user.set_password(new_password)
    user.save(update_fields=["password", "updated_at"])
    revoke_sessions(user)
    return user


@transaction.atomic
def change_password(request, *, current_password, new_password):
    user = request.user
    if not user.check_password(current_password):
        raise ValidationError({"current_password": ["That isn't your current password."]})
    try:
        password_validation.validate_password(new_password, user=user)
    except ValidationError as exc:
        raise ValidationError({"new_password": exc.messages}) from exc
    user.set_password(new_password)
    user.save(update_fields=["password", "updated_at"])
    # Other devices are logged out; this one stays signed in with a fresh session ID.
    revoke_sessions(user)
    start_session(request, user)


# --- POPIA: export and deletion ------------------------------------------------------


def export_data(user):
    """Everything RankUp holds about this person (POPIA access request)."""
    from apps.reports.models import Report

    return {
        "exported_at": timezone.now().isoformat(),
        "account": {
            "email": user.email,
            "display_name": user.display_name,
            "role": user.role,
            "created_at": user.created_at.isoformat(),
            "email_verified_at": user.email_verified_at.isoformat()
            if user.email_verified_at
            else None,
        },
        "sessions": [
            {
                "created_at": s.created_at.isoformat(),
                "last_seen_at": s.last_seen_at.isoformat(),
                "device": s.user_agent_summary,
                "ip_prefix": s.ip_prefix,
                "revoked_at": s.revoked_at.isoformat() if s.revoked_at else None,
            }
            for s in user.sessions.all()
        ],
        "saved_places": [
            {
                "label": p.label,
                "place_id": str(p.place_id) if p.place_id else None,
                "area_id": str(p.area_id) if p.area_id else None,
            }
            for p in SavedPlace.objects.filter(user=user)
        ],
        "reports": [
            {
                "report_type": r.report_type,
                "description": r.description,
                "status": r.status,
                "created_at": r.created_at.isoformat(),
            }
            for r in Report.objects.filter(reporter=user)
        ],
    }


@transaction.atomic
def delete_account(request, *, password):
    user = request.user
    if not user.check_password(password):
        raise ValidationError({"password": ["That isn't your password."]})
    logout(request)
    # Reports and audit rows keep existing but lose the link to this person (SET_NULL);
    # sessions and saved places are deleted with the account.
    user.delete()
