from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.measure import D
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import OpenUnlessSignInRequired
from apps.alerts.models import AlertType
from apps.alerts.serializers import (
    AlertInputSerializer,
    AlertQuerySerializer,
    AlertReportedSerializer,
    AlertSerializer,
    AlertTypeSerializer,
    AlertVoteInputSerializer,
)
from apps.alerts.services import active_alerts, person_key, report_alert, vote_on_alert
from apps.places.selectors import make_point

MAX_RESULTS = 100


class AlertListCreateView(APIView):
    """GET /alerts — live alerts near a point. POST /alerts — report one (no account needed)."""

    permission_classes = [OpenUnlessSignInRequired]

    @property
    def throttle_scope(self):
        # Reading is cheap; reporting is limited so one phone can't flood the map.
        return "alerts_report" if self.request.method == "POST" else "places"

    @extend_schema(parameters=[AlertQuerySerializer], responses=AlertSerializer(many=True))
    def get(self, request):
        query = AlertQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        d = query.validated_data
        point = make_point(d["lat"], d["lng"])
        alerts = (
            active_alerts()
            .filter(location__dwithin=(point, D(m=d["radius_m"])))
            .annotate(distance=Distance("location", point))
            .order_by("distance")[:MAX_RESULTS]
        )
        return Response(AlertSerializer(alerts, many=True).data)

    @extend_schema(
        request=AlertInputSerializer,
        responses={201: AlertReportedSerializer, 200: AlertReportedSerializer},
    )
    def post(self, request):
        data = AlertInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        d = data.validated_data
        alert, created = report_alert(
            alert_type=d["alert_type"],
            lat=d["location"]["lat"],
            lng=d["location"]["lng"],
            key=person_key(request),
        )
        body = AlertReportedSerializer({"created": created, "alert": alert}).data
        return Response(body, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class AlertVoteView(APIView):
    """POST /alerts/{id}/votes — "still there" or "gone"."""

    permission_classes = [OpenUnlessSignInRequired]
    throttle_scope = "alerts_vote"

    @extend_schema(request=AlertVoteInputSerializer, responses=AlertSerializer)
    def post(self, request, alert_id):
        alert = get_object_or_404(active_alerts(), id=alert_id)
        data = AlertVoteInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        alert = vote_on_alert(alert, vote=data.validated_data["vote"], key=person_key(request))
        return Response(AlertSerializer(alert).data)


class AlertTypeListView(APIView):
    """GET /alerts/types — what can be reported, with the wording passengers see."""

    permission_classes = [OpenUnlessSignInRequired]

    @extend_schema(responses=AlertTypeSerializer(many=True))
    def get(self, request):
        types = [{"code": value, "label": label} for value, label in AlertType.choices]
        return Response(AlertTypeSerializer(types, many=True).data)
