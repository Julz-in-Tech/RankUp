"""Who may call what (enforced in the backend, never only hidden in the app)."""

from django.conf import settings
from rest_framework.permissions import BasePermission, IsAuthenticated


class IsSignedIn(IsAuthenticated):
    message = "Please sign in first."


class OpenUnlessSignInRequired(BasePermission):
    """Features that need an account once RankUp launches (roadmap, "Accounts + access rules").

    While SIGN_IN_REQUIRED is off (the default, for the testing stage) everyone may
    use them. Finding ranks, searching places, safety and emergency information
    never use this: they stay open to everyone.
    """

    message = "Please sign in to use this feature."

    def has_permission(self, request, view):
        if not settings.SIGN_IN_REQUIRED:
            return True
        return bool(request.user and request.user.is_authenticated)


class IsStaffWithMfa(BasePermission):
    """Moderators and admins who completed MFA in THIS session (docs/features/09, D6)."""

    message = "Staff access needs two-step verification in this session."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_staff_role
            and user.mfa_enabled
            and request.session.get("mfa_verified") is True
        )


class IsAdminWithMfa(IsStaffWithMfa):
    message = "Only administrators can do this."

    def has_permission(self, request, view):
        return (
            super().has_permission(request, view) and request.user.role == request.user.Role.ADMIN
        )
