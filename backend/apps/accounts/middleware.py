"""Enforces revoked sessions and staff session limits on every request.

A session that was logged out elsewhere ("log out other devices", a password
reset) is ended here the next time it is used. Staff sessions also end after
30 minutes without activity (docs/features/09-accounts.md).
"""

import hashlib
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import logout
from django.utils import timezone

from apps.accounts.models import UserSession

TOUCH_EVERY = timedelta(minutes=5)  # write last_seen_at at most this often


class SessionTrackingMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        user = getattr(request, "user", None)
        key = request.session.session_key if hasattr(request, "session") else None
        if user is not None and user.is_authenticated and key:
            tracked = UserSession.objects.filter(
                session_key_hash=hashlib.sha256(key.encode()).hexdigest(), user=user
            ).first()
            now = timezone.now()
            idle_limit = timedelta(seconds=settings.STAFF_SESSION_IDLE_S)
            if tracked is None or tracked.revoked_at is not None:
                logout(request)
            elif user.is_staff_role and now - tracked.last_seen_at > idle_limit:
                tracked.revoked_at = now
                tracked.save(update_fields=["revoked_at"])
                logout(request)
            elif now - tracked.last_seen_at > TOUCH_EVERY or user.is_staff_role:
                tracked.last_seen_at = now
                tracked.save(update_fields=["last_seen_at"])
        return self.get_response(request)
