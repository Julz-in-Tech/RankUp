from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.geo.selectors import search_areas
from apps.geo.serializers import AreaSearchQuerySerializer, AreaSerializer


class AreaSearchView(APIView):
    """GET /areas/search?q= — autocomplete for suburbs, townships and landmarks."""

    permission_classes = [AllowAny]
    throttle_scope = "search"

    @extend_schema(parameters=[AreaSearchQuerySerializer], responses=AreaSerializer(many=True))
    def get(self, request):
        query = AreaSearchQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        areas = search_areas(query.validated_data["q"])
        return Response(AreaSerializer(areas, many=True).data)
