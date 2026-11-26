from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.safety.selectors import emergency_contacts, public_safety_notices
from apps.safety.serializers import (
    EmergencyContactSerializer,
    SafetyNoticeQuerySerializer,
    SafetyNoticeSerializer,
)


class SafetyNoticeListView(APIView):
    """GET /safety/notices — current moderated notices, warnings first."""

    permission_classes = [AllowAny]
    throttle_scope = "places"

    @extend_schema(
        parameters=[SafetyNoticeQuerySerializer], responses=SafetyNoticeSerializer(many=True)
    )
    def get(self, request):
        query = SafetyNoticeQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        d = query.validated_data
        notices = public_safety_notices(
            lat=d.get("lat"), lng=d.get("lng"), radius_m=d["radius_m"], area_id=d.get("area_id")
        )[:50]
        return Response(SafetyNoticeSerializer(notices, many=True).data)


class EmergencyContactListView(APIView):
    """GET /safety/emergency-contacts — numbers with their source; the user taps to call."""

    permission_classes = [AllowAny]

    @extend_schema(responses=EmergencyContactSerializer(many=True))
    def get(self, request):
        return Response(EmergencyContactSerializer(emergency_contacts(), many=True).data)
