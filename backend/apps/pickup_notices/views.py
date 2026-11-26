from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import OpenUnlessSignInRequired
from apps.pickup_notices.models import EhailingService
from apps.pickup_notices.selectors import find_notices, public_notices
from apps.pickup_notices.serializers import (
    EhailingServiceSerializer,
    NoticeQuerySerializer,
    PickupNoticeSerializer,
)

MAX_RESULTS = 50


class PickupNoticeListView(APIView):
    """GET /pickup-notices — near a point (closest first), in an area, or all (newest first)."""

    permission_classes = [OpenUnlessSignInRequired]
    throttle_scope = "places"

    @extend_schema(parameters=[NoticeQuerySerializer], responses=PickupNoticeSerializer(many=True))
    def get(self, request):
        query = NoticeQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        d = query.validated_data
        notices = find_notices(
            lat=d.get("lat"),
            lng=d.get("lng"),
            radius_m=d["radius_m"],
            area_id=d.get("area_id"),
            service=d.get("service"),
            notice_type=d.get("type"),
        )[:MAX_RESULTS]
        return Response(PickupNoticeSerializer(notices, many=True).data)


class PickupNoticeDetailView(APIView):
    """GET /pickup-notices/{id}"""

    permission_classes = [OpenUnlessSignInRequired]
    throttle_scope = "places"

    @extend_schema(responses=PickupNoticeSerializer)
    def get(self, request, notice_id):
        notice = get_object_or_404(public_notices(), id=notice_id)
        return Response(PickupNoticeSerializer(notice).data)


class EhailingServiceListView(APIView):
    """GET /ehailing-services — for the service filter."""

    permission_classes = [OpenUnlessSignInRequired]

    @extend_schema(responses=EhailingServiceSerializer(many=True))
    def get(self, request):
        services = EhailingService.objects.all()
        return Response(EhailingServiceSerializer(services, many=True).data)
