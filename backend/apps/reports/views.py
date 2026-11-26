from django.core.exceptions import ValidationError as DjangoValidationError
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework.views import APIView

from apps.places.selectors import make_point
from apps.reports.serializers import ReportCreatedSerializer, ReportInputSerializer
from apps.reports.services import EmailNotVerified, submit_report


class SignInRequired(APIException):
    """401 with type "sign_in_required", so the app can offer to sign in (decision D8)."""

    status_code = 401
    default_code = "sign_in_required"
    default_detail = "Please sign in to report this kind of problem."


class EmailNotVerifiedError(APIException):
    status_code = 403
    default_code = "email_not_verified"
    default_detail = "Confirm your email address first."


class ReportAnonThrottle(AnonRateThrottle):
    scope = "reports_anon"  # 3 per day per IP (api-contracts.md §6)


class ReportUserThrottle(UserRateThrottle):
    scope = "reports_user"  # 10 per day per account

    def get_cache_key(self, request, view):
        if not request.user.is_authenticated:
            return None  # anonymous senders are limited by ReportAnonThrottle
        return super().get_cache_key(request, view)


class ReportCreateView(APIView):
    """POST /reports — a private report for moderators. It is never published as is."""

    permission_classes = [AllowAny]
    throttle_classes = [ReportAnonThrottle, ReportUserThrottle]

    @extend_schema(request=ReportInputSerializer, responses={201: ReportCreatedSerializer})
    def post(self, request):
        data = ReportInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        d = data.validated_data
        location = d.get("location")
        try:
            report = submit_report(
                user=request.user,
                report_type=d["report_type"],
                description=d["description"],
                target_type=d.get("target_type", ""),
                target_id=d.get("target_id"),
                location=make_point(location["lat"], location["lng"]) if location else None,
            )
        except PermissionError as exc:
            raise SignInRequired(str(exc)) from exc
        except EmailNotVerified as exc:
            raise EmailNotVerifiedError(str(exc)) from exc
        except DjangoValidationError as exc:
            raise ValidationError({"non_field_errors": exc.messages}) from exc
        return Response(
            ReportCreatedSerializer({"id": report.id, "status": report.status}).data,
            status=status.HTTP_201_CREATED,
        )
