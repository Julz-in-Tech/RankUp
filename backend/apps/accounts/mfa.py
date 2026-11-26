"""Two-step verification for staff: authenticator-app codes (TOTP, RFC 6238).

The TOTP maths is the standard 20-line algorithm from the RFC, using only
Python's own hmac/hashlib. The secret is encrypted at rest with Fernet
(AES + HMAC from the `cryptography` package), keyed from SECRET_KEY, so a
database copy alone can't be used to generate codes. Recovery codes are stored
as SHA-256 hashes (they are long random values, so a fast hash is safe).
"""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import MfaRecoveryCode

STEP_S = 30
DIGITS = 6
RECOVERY_CODE_COUNT = 10


def _fernet():
    key = hashlib.sha256(f"rankup-mfa|{settings.SECRET_KEY}".encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt_secret(secret):
    return _fernet().encrypt(secret.encode()).decode()


def decrypt_secret(token):
    try:
        return _fernet().decrypt(token.encode()).decode()
    except InvalidToken:
        return None


def new_secret():
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def totp(secret, at=None, step_offset=0):
    """The 6-digit code for a moment in time (RFC 6238 / RFC 4226)."""
    key = base64.b32decode(secret + "=" * (-len(secret) % 8))
    counter = int((at if at is not None else time.time()) // STEP_S) + step_offset
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    value = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(value % 10**DIGITS).zfill(DIGITS)


def verify_code(secret, code, at=None):
    """Accept the current code and one step either side (phone clocks drift a little)."""
    return any(hmac.compare_digest(totp(secret, at, offset), code) for offset in (-1, 0, 1))


def otpauth_url(secret, email):
    label = quote(f"RankUp:{email}")
    return f"otpauth://totp/{label}?secret={secret}&issuer=RankUp&digits={DIGITS}&period={STEP_S}"


def _code_hash(code):
    return hashlib.sha256(code.upper().replace("-", "").encode()).hexdigest()


@transaction.atomic
def new_recovery_codes(user):
    """Replace the user's recovery codes; returns the plain codes to show ONCE."""
    MfaRecoveryCode.objects.filter(user=user).delete()
    codes = [
        f"{secrets.token_hex(4)}-{secrets.token_hex(4)}".upper() for _ in range(RECOVERY_CODE_COUNT)
    ]
    MfaRecoveryCode.objects.bulk_create(
        [MfaRecoveryCode(user=user, code_hash=_code_hash(c)) for c in codes]
    )
    return codes


def use_recovery_code(user, code):
    row = MfaRecoveryCode.objects.filter(
        user=user, code_hash=_code_hash(code), used_at__isnull=True
    ).first()
    if row is None:
        return False
    row.used_at = timezone.now()
    row.save(update_fields=["used_at"])
    return True
