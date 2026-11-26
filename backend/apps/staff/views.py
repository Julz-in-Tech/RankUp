"""Staff endpoints for the admin dashboard: /api/v1/admin/* (api-contracts.md §5, D6).

Every view needs a moderator or admin who completed two-step verification in
this session (IsStaffWithMfa). Every change goes through a service that writes
the audit log. Reporter identities and exact report locations are shown here,
to staff only.
"""

from datetime import timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.permissions import IsAdminWithMfa, IsStaffWithMfa
from apps.alerts.models import CommunityAlert
from apps.alerts.services import hide_alert
from apps.audit.models import AuditLog
from apps.audit.services import record_action
from apps.core.models import DataSource
from apps.core.pagination import StandardPagination
from apps.core.serializers import LatLngField, StrictInputSerializer
from apps.core.verification import VerificationStatus
from apps.places.selectors import make_point
from apps.reports.models import Report
from apps.reports.services import transition_report
from apps.reports.state_machine import TransitionNotAllowed
from apps.safety.models import SafetyNotice
from apps.safety.services import save_safety_notice
from apps.taxi_routes.fare_services import review_fare
from apps.taxi_routes.models import TaxiFare


class Conflict(APIException):
    status_code = 409
    default_code = "conflict"
    default_detail = "That change isn't allowed from the current state."


# --- Serializers ----------------------------------------------------------------------


class StaffReportSerializer(serializers.ModelSerializer):
    report_type_label = serializers.CharField(source="get_report_type_display")
    status_label = serializers.CharField(source="get_status_display")
    reporter_email = serializers.SerializerMethodField()
    location = LatLngField(allow_null=True)
    events = serializers.SerializerMethodField()

    class Meta:
        model = Report
        fields = [
            "id",
            "report_type",
            "report_type_label",
            "status",
            "status_label",
            "description",
            "target_type",
            "target_id",
            "location",
            "reporter_email",
            "resolution_note",
            "created_at",
            "resolved_at",
            "events",
        ]

    def get_reporter_email(self, obj) -> str | None:
        return obj.reporter.email if obj.reporter else None

    def get_events(self, obj) -> list:
        return [
            {
                "from_status": e.from_status,
                "to_status": e.to_status,
                "note": e.note,
                "created_at": e.created_at,
                "actor": e.actor.email if e.actor else None,
            }
            for e in obj.events.select_related("actor").all()
        ]


class TransitionSerializer(StrictInputSerializer):
    to_status = serializers.ChoiceField(choices=Report.Status.choices)
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")
    duplicate_of = serializers.UUIDField(required=False)


class StaffAlertSerializer(serializers.ModelSerializer):
    alert_type_label = serializers.CharField(source="get_alert_type_display")
    location = LatLngField()

    class Meta:
        model = CommunityAlert
        fields = [
            "id",
            "alert_type",
            "alert_type_label",
            "location",
            "created_at",
            "last_confirmed_at",
            "expires_at",
            "still_there_count",
            "gone_count",
            "hidden_at",
            "hidden_reason",
        ]


class HideSerializer(StrictInputSerializer):
    reason = serializers.CharField(max_length=200)


class SafetyNoticeInputSerializer(StrictInputSerializer):
    notice_type = serializers.ChoiceField(choices=SafetyNotice.NoticeType.choices)
    severity = serializers.ChoiceField(choices=SafetyNotice.Severity.choices)
    title = serializers.CharField(max_length=140)
    body = serializers.CharField(max_length=4000)
    source_name = serializers.CharField(
        max_length=200,
        help_text="Where this comes from, e.g. 'SANTACO Gauteng statement, 26 Nov 2026'.",
    )
    source_url = serializers.URLField(required=False, allow_blank=True)
    lat = serializers.FloatField(min_value=-35, max_value=-15, required=False)
    lng = serializers.FloatField(min_value=10, max_value=41, required=False)
    valid_until = serializers.DateTimeField(required=False, allow_null=True)


class StaffSafetyNoticeSerializer(serializers.ModelSerializer):
    source = serializers.CharField(source="source.name")
    location = LatLngField(source="display_location", allow_null=True)

    class Meta:
        model = SafetyNotice
        fields = [
            "id",
            "notice_type",
            "severity",
            "title",
            "body",
            "source",
            "location",
            "valid_from",
            "valid_until",
            "is_published",
        ]


class AuditRowSerializer(serializers.ModelSerializer):
    actor = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "created_at",
            "actor",
            "actor_role",
            "action",
            "entity_type",
            "entity_id",
            "changes",
        ]

    def get_actor(self, obj) -> str | None:
        return obj.actor.email if obj.actor else None


class StaffUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "display_name",
            "role",
            "is_active",
            "mfa_enabled",
            "email_verified_at",
            "created_at",
        ]


class UserUpdateSerializer(StrictInputSerializer):
    role = serializers.ChoiceField(choices=User.Role.choices, required=False)
    is_active = serializers.BooleanField(required=False)


def _paginated(name, item):
    """Response shape of a paged list (for the API schema and the generated app types)."""
    return type(
        name,
        (serializers.Serializer,),
        {
            "count": serializers.IntegerField(),
            "page": serializers.IntegerField(),
            "page_size": serializers.IntegerField(),
            "results": item(many=True),
        },
    )


PaginatedStaffReportListSerializer = _paginated(
    "PaginatedStaffReportListSerializer", StaffReportSerializer
)
PaginatedAuditListSerializer = _paginated("PaginatedAuditListSerializer", AuditRowSerializer)
PaginatedStaffUserListSerializer = _paginated(
    "PaginatedStaffUserListSerializer", StaffUserSerializer
)


class StatsSerializer(serializers.Serializer):
    reports_waiting = serializers.IntegerField()
    reports_in_review = serializers.IntegerField()
    reports_last_7_days = serializers.IntegerField()
    live_alerts = serializers.IntegerField()
    alerts_hidden_last_7_days = serializers.IntegerField()
    users = serializers.IntegerField()
    fares_waiting = serializers.IntegerField()


# --- Views ----------------------------------------------------------------------------


class ReportQueueView(APIView):
    """GET /admin/reports?status=submitted — the moderation queue, oldest first."""

    permission_classes = [IsStaffWithMfa]

    @extend_schema(responses=PaginatedStaffReportListSerializer)
    def get(self, request):
        wanted = request.query_params.get("status")
        qs = Report.objects.select_related("reporter").prefetch_related("events")
        if wanted:
            if wanted not in Report.Status.values:
                raise ValidationError({"status": ["Unknown status."]})
            qs = qs.filter(status=wanted)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs.order_by("created_at"), request, view=self)
        return paginator.get_paginated_response(StaffReportSerializer(page, many=True).data)


class ReportDetailView(APIView):
    permission_classes = [IsStaffWithMfa]

    @extend_schema(responses=StaffReportSerializer)
    def get(self, request, report_id):
        return Response(StaffReportSerializer(get_object_or_404(Report, pk=report_id)).data)


class ReportTransitionView(APIView):
    """POST /admin/reports/{id}/transition {to_status, note}.

    409 if the state machine forbids the move.
    """

    permission_classes = [IsStaffWithMfa]

    @extend_schema(request=TransitionSerializer, responses=StaffReportSerializer)
    def post(self, request, report_id):
        report = get_object_or_404(Report, pk=report_id)
        data = TransitionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        d = data.validated_data
        original = (
            get_object_or_404(Report, pk=d["duplicate_of"]) if d.get("duplicate_of") else None
        )
        try:
            report = transition_report(
                report,
                actor=request.user,
                to_status=d["to_status"],
                note=d["note"],
                duplicate_of=original,
            )
        except TransitionNotAllowed as exc:
            raise Conflict(str(exc)) from exc
        except DjangoValidationError as exc:
            raise ValidationError({"non_field_errors": exc.messages}) from exc
        return Response(StaffReportSerializer(report).data)


class StaffAlertListView(APIView):
    """GET /admin/alerts — live and recently hidden alerts (last 24 h)."""

    permission_classes = [IsStaffWithMfa]

    @extend_schema(responses=StaffAlertSerializer(many=True))
    def get(self, request):
        since = timezone.now() - timedelta(hours=24)
        alerts = CommunityAlert.objects.filter(created_at__gte=since).order_by("-created_at")[:200]
        return Response(StaffAlertSerializer(alerts, many=True).data)


class StaffAlertHideView(APIView):
    permission_classes = [IsStaffWithMfa]

    @extend_schema(request=HideSerializer, responses=StaffAlertSerializer)
    def post(self, request, alert_id):
        alert = get_object_or_404(CommunityAlert, pk=alert_id, hidden_at__isnull=True)
        data = HideSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return Response(
            StaffAlertSerializer(
                hide_alert(alert, actor=request.user, reason=data.validated_data["reason"])
            ).data
        )


class StaffSafetyNoticeView(APIView):
    """GET/POST /admin/safety-notices.

    Publish a checked notice (e.g. a confirmed strike), with its source.
    """

    permission_classes = [IsStaffWithMfa]

    @extend_schema(responses=StaffSafetyNoticeSerializer(many=True))
    def get(self, request):
        notices = (
            SafetyNotice.objects.filter(deleted_at__isnull=True)
            .select_related("source")
            .order_by("-valid_from")[:100]
        )
        return Response(StaffSafetyNoticeSerializer(notices, many=True).data)

    @extend_schema(
        request=SafetyNoticeInputSerializer, responses={201: StaffSafetyNoticeSerializer}
    )
    def post(self, request):
        data = SafetyNoticeInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        d = data.validated_data
        if ("lat" in d) != ("lng" in d):
            raise ValidationError({"non_field_errors": ["Send both lat and lng, or neither."]})
        with transaction.atomic():
            source, _ = DataSource.objects.get_or_create(
                name=d["source_name"],
                defaults={"kind": DataSource.Kind.FIELD_SURVEY, "url": d.get("source_url", "")},
            )
            notice = SafetyNotice(
                notice_type=d["notice_type"],
                severity=d["severity"],
                title=d["title"],
                body=d["body"],
                source=source,
                display_location=make_point(d["lat"], d["lng"]) if "lat" in d else None,
                valid_from=timezone.now(),
                valid_until=d.get("valid_until"),
                verification_status=VerificationStatus.VERIFIED,
                verified_by=request.user,
                last_verified_at=timezone.now(),
                is_published=True,
            )
            save_safety_notice(notice, actor=request.user)
        return Response(StaffSafetyNoticeSerializer(notice).data, status=status.HTTP_201_CREATED)


class StaffSafetyNoticeUnpublishView(APIView):
    permission_classes = [IsStaffWithMfa]

    @extend_schema(request=None, responses=StaffSafetyNoticeSerializer)
    def post(self, request, notice_id):
        notice = get_object_or_404(SafetyNotice, pk=notice_id, deleted_at__isnull=True)
        notice.is_published = False
        save_safety_notice(notice, actor=request.user)
        return Response(StaffSafetyNoticeSerializer(notice).data)


class AuditLogView(APIView):
    """GET /admin/audit-log — moderators see their own actions, admins see everyone's (D6)."""

    permission_classes = [IsStaffWithMfa]

    @extend_schema(responses=PaginatedAuditListSerializer)
    def get(self, request):
        qs = AuditLog.objects.select_related("actor")
        if request.user.role != User.Role.ADMIN:
            qs = qs.filter(actor=request.user)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs.order_by("-created_at"), request, view=self)
        return paginator.get_paginated_response(AuditRowSerializer(page, many=True).data)


class StatsView(APIView):
    permission_classes = [IsStaffWithMfa]

    @extend_schema(responses=StatsSerializer)
    def get(self, request):
        now = timezone.now()
        by_status = dict(Report.objects.values_list("status").annotate(n=Count("id")))
        return Response(
            {
                "reports_waiting": by_status.get(Report.Status.SUBMITTED, 0),
                "reports_in_review": by_status.get(Report.Status.IN_REVIEW, 0),
                "reports_last_7_days": Report.objects.filter(
                    created_at__gte=now - timedelta(days=7)
                ).count(),
                "live_alerts": CommunityAlert.objects.filter(
                    hidden_at__isnull=True, expires_at__gt=now
                ).count(),
                "alerts_hidden_last_7_days": CommunityAlert.objects.filter(
                    hidden_at__gte=now - timedelta(days=7)
                ).count(),
                "users": User.objects.filter(is_active=True).count(),
                "fares_waiting": TaxiFare.objects.filter(
                    review_status=TaxiFare.Review.PENDING
                ).count(),
            }
        )


class UserListView(APIView):
    permission_classes = [IsAdminWithMfa]

    @extend_schema(responses=PaginatedStaffUserListSerializer)
    def get(self, request):
        qs = User.objects.order_by("email")
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(email__icontains=q[:100])
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        return paginator.get_paginated_response(StaffUserSerializer(page, many=True).data)


class UserUpdateView(APIView):
    """PATCH /admin/users/{id} {role, is_active} — admins only, never their own account."""

    permission_classes = [IsAdminWithMfa]

    @extend_schema(request=UserUpdateSerializer, responses=StaffUserSerializer)
    def patch(self, request, user_id):
        user = get_object_or_404(User, pk=user_id)
        if user.pk == request.user.pk:
            raise PermissionDenied("You can't change your own role or deactivate yourself.")
        data = UserUpdateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        changes = {}
        for field, value in data.validated_data.items():
            if getattr(user, field) != value:
                changes[field] = {"from": getattr(user, field), "to": value}
                setattr(user, field, value)
        if changes:
            with transaction.atomic():
                user.save(update_fields=[*changes, "updated_at"])
                if "is_active" in changes and not user.is_active or "role" in changes:
                    from apps.accounts.services import revoke_sessions

                    revoke_sessions(user)  # a demoted or blocked person is signed out at once
                record_action(
                    actor=request.user, action="user.update", entity=user, changes=changes
                )
        return Response(StaffUserSerializer(user).data)


class StaffTaxiFareSerializer(serializers.ModelSerializer):
    origin = serializers.CharField(source="origin_place.name")
    amount = serializers.DecimalField(max_digits=7, decimal_places=2, coerce_to_string=False)
    reporter_email = serializers.SerializerMethodField()
    has_route = serializers.SerializerMethodField()

    class Meta:
        model = TaxiFare
        fields = [
            "id",
            "origin",
            "destination_label",
            "amount",
            "reported_on",
            "created_at",
            "review_status",
            "review_note",
            "reporter_email",
            "has_route",
        ]

    def get_reporter_email(self, obj) -> str | None:
        return obj.reporter.email if obj.reporter else None

    def get_has_route(self, obj) -> bool:
        return obj.route_id is not None


class FareReviewSerializer(StrictInputSerializer):
    decision = serializers.ChoiceField(choices=["approve", "reject"])
    note = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")


class StaffTaxiFareListView(APIView):
    """GET /admin/taxi-fares?status=pending — passenger fares waiting for review, oldest first."""

    permission_classes = [IsStaffWithMfa]

    @extend_schema(responses=StaffTaxiFareSerializer(many=True))
    def get(self, request):
        wanted = request.query_params.get("status", TaxiFare.Review.PENDING)
        if wanted not in TaxiFare.Review.values:
            raise ValidationError({"status": ["Unknown status."]})
        fares = TaxiFare.objects.filter(review_status=wanted).select_related(
            "origin_place", "reporter"
        )
        return Response(StaffTaxiFareSerializer(fares.order_by("created_at")[:200], many=True).data)


class StaffTaxiFareReviewView(APIView):
    """POST /admin/taxi-fares/{id}/review {decision: approve|reject, note} — audited."""

    permission_classes = [IsStaffWithMfa]

    @extend_schema(request=FareReviewSerializer, responses=StaffTaxiFareSerializer)
    def post(self, request, fare_id):
        fare = get_object_or_404(TaxiFare, pk=fare_id)
        data = FareReviewSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            fare = review_fare(
                fare,
                actor=request.user,
                approve=data.validated_data["decision"] == "approve",
                note=data.validated_data["note"],
            )
        except DjangoValidationError as exc:
            raise Conflict(exc.messages[0]) from exc
        return Response(StaffTaxiFareSerializer(fare).data)
