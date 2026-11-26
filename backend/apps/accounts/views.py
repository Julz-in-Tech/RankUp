"""Account endpoints: /auth/* and /me/* (docs/api-contracts.md §3–4).

Every /me query is filtered by request.user, so nobody can see or change another
person's data; an ID that isn't yours gives 404, not 403 (IDOR rule).
"""

from django.contrib.auth import authenticate
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from apps.accounts import mfa, services
from apps.accounts.models import SavedPlace, UserSession
from apps.accounts.permissions import IsSignedIn
from apps.accounts.serializers import (
    ChangePasswordSerializer,
    EmailSerializer,
    LoginResultSerializer,
    LoginSerializer,
    MessageSerializer,
    MfaCodeSerializer,
    MfaConfirmSerializer,
    MfaSetupSerializer,
    MyReportSerializer,
    PasswordSerializer,
    ProfileUpdateSerializer,
    RecoveryCodesSerializer,
    RegisterSerializer,
    ResetConfirmSerializer,
    SavedPlaceInputSerializer,
    SavedPlaceSerializer,
    SavedPlaceUpdateSerializer,
    SessionSerializer,
    SessionUserSerializer,
    TokenSerializer,
)
from apps.audit.services import record_action
from apps.geo.models import Area
from apps.places.selectors import public_places
from apps.reports.models import Report


def _django_errors(exc):
    """Turn Django ValidationErrors (e.g. password rules) into a 400 problem response."""
    if hasattr(exc, "message_dict"):
        return ValidationError(exc.message_dict)
    return ValidationError({"non_field_errors": exc.messages})


# --- Rate limits (api-contracts.md §6) -----------------------------------------------


class LoginIpEmailThrottle(SimpleRateThrottle):
    """5 per minute for one email from one IP: slows password guessing on one account."""

    scope = "login_ip_email"

    def get_cache_key(self, request, view):
        email = (
            str(request.data.get("email", "")).strip().lower() if hasattr(request, "data") else ""
        )
        return self.cache_format % {
            "scope": self.scope,
            "ident": f"{self.get_ident(request)}|{email}",
        }


class LoginIpThrottle(SimpleRateThrottle):
    """20 per hour from one IP: slows trying many accounts."""

    scope = "login_ip"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class _IpThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class RegisterThrottle(_IpThrottle):
    scope = "register"


class ResetThrottle(_IpThrottle):
    scope = "password_reset"


class MfaThrottle(SimpleRateThrottle):
    """5 tries per 5 minutes per session: a 6-digit code can't be guessed in time."""

    scope = "mfa"
    # DRF rates only allow one unit of time ("5/min"), so the 5-minute window is set here.
    rate = "5/300s"

    def parse_rate(self, rate):
        return 5, 300

    def get_cache_key(self, request, view):
        key = request.session.session_key or self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": key}


SAME_REGISTER_ANSWER = (
    "Thanks. If you can use that email address, we've sent you a link to confirm it."
)
SAME_RESET_ANSWER = (
    "If an account exists for that email address, we've sent a link to reset the password."
)


# --- /auth ----------------------------------------------------------------------------


class CsrfView(APIView):
    """GET /auth/csrf — sets the CSRF cookie the app sends back on every change."""

    permission_classes = [AllowAny]

    @extend_schema(responses=MessageSerializer)
    def get(self, request):
        get_token(request)
        return Response({"detail": "ok"})


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [RegisterThrottle]

    @extend_schema(request=RegisterSerializer, responses={202: MessageSerializer})
    def post(self, request):
        data = RegisterSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.register(**data.validated_data)
        except DjangoValidationError as exc:
            # Password rules are the only error shown;
            # they say nothing about whether the email exists.
            raise ValidationError({"password": exc.messages}) from exc
        return Response({"detail": SAME_REGISTER_ANSWER}, status=status.HTTP_202_ACCEPTED)


class VerifyEmailView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "register"

    @extend_schema(request=TokenSerializer, responses=MessageSerializer)
    def post(self, request):
        data = TokenSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.verify_email(data.validated_data["token"])
        except DjangoValidationError as exc:
            raise _django_errors(exc) from exc
        return Response({"detail": "Your email address is confirmed."})


class ResendVerificationView(APIView):
    permission_classes = [IsSignedIn]
    throttle_classes = [ResetThrottle]

    @extend_schema(request=None, responses=MessageSerializer)
    def post(self, request):
        if request.user.email_verified_at is None:
            services.send_verification_email(request.user)
        return Response({"detail": "We've sent you a new confirmation link."})


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [LoginIpEmailThrottle, LoginIpThrottle]

    @extend_schema(request=LoginSerializer, responses=LoginResultSerializer)
    def post(self, request):
        data = LoginSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        user = authenticate(
            request, username=data.validated_data["email"], password=data.validated_data["password"]
        )
        if user is None or not user.is_active:
            # Same message whether the email exists or the password is wrong.
            raise AuthenticationFailed("Invalid email or password.")
        services.start_session(request, user)
        body = {
            "mfa_required": user.is_staff_role,
            "mfa_setup_required": user.is_staff_role and not user.mfa_enabled,
            "user": user,
        }
        return Response(LoginResultSerializer(body, context={"request": request}).data)


class LogoutView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(request=None, responses=MessageSerializer)
    def post(self, request):
        if request.user.is_authenticated:
            services.end_session(request)
        return Response({"detail": "Signed out."})


class SessionView(APIView):
    """GET /auth/session — who is signed in, or 401."""

    permission_classes = [IsSignedIn]

    @extend_schema(responses=SessionUserSerializer)
    def get(self, request):
        return Response(SessionUserSerializer(request.user, context={"request": request}).data)


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ResetThrottle]

    @extend_schema(request=EmailSerializer, responses={202: MessageSerializer})
    def post(self, request):
        data = EmailSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.request_password_reset(data.validated_data["email"])
        return Response({"detail": SAME_RESET_ANSWER}, status=status.HTTP_202_ACCEPTED)


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ResetThrottle]

    @extend_schema(request=ResetConfirmSerializer, responses=MessageSerializer)
    def post(self, request):
        data = ResetConfirmSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.confirm_password_reset(**data.validated_data)
        except DjangoValidationError as exc:
            raise _django_errors(exc) from exc
        return Response(
            {
                "detail": (
                    "Your password is changed. You've been signed out everywhere; sign in again."
                )
            }
        )


# --- /auth/mfa (staff) ----------------------------------------------------------------


def _require_staff(request):
    if not request.user.is_staff_role:
        raise PermissionDenied("Two-step verification is for staff accounts.")


class MfaSetupView(APIView):
    """POST /auth/mfa/setup — a new secret to add to an authenticator app.

    It is not active until confirmed.
    """

    permission_classes = [IsSignedIn]

    @extend_schema(request=None, responses=MfaSetupSerializer)
    def post(self, request):
        _require_staff(request)
        if request.user.mfa_enabled:
            raise PermissionDenied("Two-step verification is already set up.")
        secret = mfa.new_secret()
        request.session["mfa_pending_secret"] = mfa.encrypt_secret(secret)
        return Response(
            {"secret": secret, "otpauth_url": mfa.otpauth_url(secret, request.user.email)}
        )


class MfaConfirmView(APIView):
    """POST /auth/mfa/confirm — the first code proves the app works; returns recovery codes ONCE."""

    permission_classes = [IsSignedIn]
    throttle_classes = [MfaThrottle]

    @extend_schema(request=MfaConfirmSerializer, responses=RecoveryCodesSerializer)
    def post(self, request):
        _require_staff(request)
        data = MfaConfirmSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        pending = request.session.get("mfa_pending_secret")
        secret = mfa.decrypt_secret(pending) if pending else None
        if not secret or not mfa.verify_code(secret, data.validated_data["code"]):
            raise ValidationError(
                {
                    "code": [
                        "That code didn't work. Check your phone's clock and try the newest code."
                    ]
                }
            )
        user = request.user
        with transaction.atomic():
            user.mfa_secret_encrypted = pending
            user.mfa_enabled = True
            user.save(update_fields=["mfa_secret_encrypted", "mfa_enabled", "updated_at"])
            codes = mfa.new_recovery_codes(user)
            record_action(actor=user, action="user.mfa_enabled", entity=user)
        del request.session["mfa_pending_secret"]
        services.rotate_session(request)  # new session ID at a privilege change
        request.session["mfa_verified"] = True
        return Response({"recovery_codes": codes})


class MfaVerifyView(APIView):
    """POST /auth/mfa/verify — the code (or a recovery code) after signing in."""

    permission_classes = [IsSignedIn]
    throttle_classes = [MfaThrottle]

    @extend_schema(request=MfaCodeSerializer, responses=SessionUserSerializer)
    def post(self, request):
        _require_staff(request)
        user = request.user
        if not user.mfa_enabled:
            raise PermissionDenied("Set up two-step verification first.")
        data = MfaCodeSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        secret = mfa.decrypt_secret(user.mfa_secret_encrypted)
        code = data.validated_data.get("code")
        ok = (code and secret and mfa.verify_code(secret, code)) or (
            data.validated_data.get("recovery_code")
            and mfa.use_recovery_code(user, data.validated_data["recovery_code"])
        )
        if not ok:
            raise ValidationError({"code": ["That code didn't work."]})
        services.rotate_session(request)  # new session ID at a privilege change
        request.session["mfa_verified"] = True
        return Response(SessionUserSerializer(user, context={"request": request}).data)


# --- /me ------------------------------------------------------------------------------


class MeView(APIView):
    permission_classes = [IsSignedIn]

    @extend_schema(responses=SessionUserSerializer)
    def get(self, request):
        return Response(SessionUserSerializer(request.user, context={"request": request}).data)

    @extend_schema(request=ProfileUpdateSerializer, responses=SessionUserSerializer)
    def patch(self, request):
        data = ProfileUpdateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        request.user.display_name = data.validated_data["display_name"].strip()
        request.user.save(update_fields=["display_name", "updated_at"])
        return Response(SessionUserSerializer(request.user, context={"request": request}).data)

    @extend_schema(request=PasswordSerializer, responses={204: None})
    def delete(self, request):
        data = PasswordSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.delete_account(request, password=data.validated_data["password"])
        except DjangoValidationError as exc:
            raise _django_errors(exc) from exc
        return Response(status=status.HTTP_204_NO_CONTENT)


class ChangePasswordView(APIView):
    permission_classes = [IsSignedIn]
    throttle_classes = [ResetThrottle]

    @extend_schema(request=ChangePasswordSerializer, responses=MessageSerializer)
    def post(self, request):
        data = ChangePasswordSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            services.change_password(request, **data.validated_data)
        except DjangoValidationError as exc:
            raise _django_errors(exc) from exc
        return Response({"detail": "Password changed. Other devices have been signed out."})


class ExportView(APIView):
    """GET /me/export — everything we hold about you (POPIA)."""

    permission_classes = [IsSignedIn]
    throttle_scope = "geocode"  # 10/min: a full export is a heavy request

    @extend_schema(responses=dict)
    def get(self, request):
        response = Response(services.export_data(request.user))
        response["Content-Disposition"] = 'attachment; filename="rankup-my-data.json"'
        return response


class SessionListView(APIView):
    permission_classes = [IsSignedIn]

    @extend_schema(responses=SessionSerializer(many=True))
    def get(self, request):
        sessions = UserSession.objects.filter(user=request.user, revoked_at__isnull=True)
        current = services.current_session(request)
        return Response(
            SessionSerializer(
                sessions, many=True, context={"current_id": current.pk if current else None}
            ).data
        )

    @extend_schema(request=None, responses=MessageSerializer)
    def delete(self, request):
        """Sign out every OTHER device."""
        count = services.revoke_sessions(
            request.user, except_session=services.current_session(request)
        )
        return Response(
            {"detail": f"Signed out of {count} other {'device' if count == 1 else 'devices'}."}
        )


class SessionDetailView(APIView):
    permission_classes = [IsSignedIn]

    @extend_schema(request=None, responses={204: None})
    def delete(self, request, session_id):
        session = get_object_or_404(
            UserSession, pk=session_id, user=request.user, revoked_at__isnull=True
        )
        session.revoked_at = timezone.now()
        session.save(update_fields=["revoked_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class MyReportsView(APIView):
    permission_classes = [IsSignedIn]

    @extend_schema(responses=MyReportSerializer(many=True))
    def get(self, request):
        reports = Report.objects.filter(reporter=request.user).order_by("-created_at")[:100]
        return Response(MyReportSerializer(reports, many=True).data)


class SavedPlaceListView(APIView):
    permission_classes = [IsSignedIn]

    @extend_schema(responses=SavedPlaceSerializer(many=True))
    def get(self, request):
        places = SavedPlace.objects.filter(user=request.user).select_related("place", "area")
        return Response(SavedPlaceSerializer(places, many=True).data)

    @extend_schema(request=SavedPlaceInputSerializer, responses={201: SavedPlaceSerializer})
    def post(self, request):
        data = SavedPlaceInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        d = data.validated_data
        if SavedPlace.objects.filter(user=request.user).count() >= 50:
            raise ValidationError({"non_field_errors": ["You can save up to 50 places."]})
        place = get_object_or_404(public_places(), pk=d["place_id"]) if d.get("place_id") else None
        area = get_object_or_404(Area, pk=d["area_id"]) if d.get("area_id") else None
        saved = SavedPlace.objects.create(
            user=request.user, label=d["label"].strip(), place=place, area=area
        )
        return Response(SavedPlaceSerializer(saved).data, status=status.HTTP_201_CREATED)


class SavedPlaceDetailView(APIView):
    permission_classes = [IsSignedIn]

    def _mine(self, request, saved_id):
        return get_object_or_404(SavedPlace, pk=saved_id, user=request.user)

    @extend_schema(request=SavedPlaceUpdateSerializer, responses=SavedPlaceSerializer)
    def patch(self, request, saved_id):
        saved = self._mine(request, saved_id)
        data = SavedPlaceUpdateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        saved.label = data.validated_data["label"].strip()
        saved.save(update_fields=["label", "updated_at"])
        return Response(SavedPlaceSerializer(saved).data)

    @extend_schema(request=None, responses={204: None})
    def delete(self, request, saved_id):
        self._mine(request, saved_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
