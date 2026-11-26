from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import OpenUnlessSignInRequired
from apps.geo.directions import walking_route
from apps.geo.geocoding import reverse_geocode
from apps.geo.selectors import search_areas
from apps.geo.serializers import (
    AreaSearchQuerySerializer,
    AreaSerializer,
    ReverseGeocodeQuerySerializer,
    ReverseGeocodeSerializer,
    WalkingDirectionsQuerySerializer,
    WalkingRouteSerializer,
)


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


class WalkingDirectionsView(APIView):
    """GET /directions/walking — a walking route between two points.

    Privacy: the coordinates are passed to the routing service and then
    forgotten. They are never saved, and the log filter removes them from
    request logs (they are in the query string).
    """

    permission_classes = [OpenUnlessSignInRequired]
    throttle_scope = "directions"

    @extend_schema(parameters=[WalkingDirectionsQuerySerializer], responses=WalkingRouteSerializer)
    def get(self, request):
        query = WalkingDirectionsQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        data = query.validated_data
        route = walking_route(
            (data["from_lat"], data["from_lng"]), (data["to_lat"], data["to_lng"])
        )
        return Response(
            WalkingRouteSerializer(
                {
                    "distance_m": route.distance_m,
                    "duration_s": route.duration_s,
                    "path": [{"lat": lat, "lng": lng} for lat, lng in route.path],
                    "steps": [
                        {
                            "instruction": step.instruction,
                            "distance_m": step.distance_m,
                            "location": {"lat": step.location[0], "lng": step.location[1]},
                        }
                        for step in route.steps
                    ],
                    "attribution": settings.DIRECTIONS_ATTRIBUTION,
                }
            ).data
        )


class ReverseGeocodeView(APIView):
    """GET /geocode/reverse — the street address at a point ("you are near …").

    Privacy: the point is passed to the address service and then forgotten;
    results are not cached on the server and the log filter strips the query.
    """

    permission_classes = [AllowAny]
    throttle_scope = "geocode"

    @extend_schema(parameters=[ReverseGeocodeQuerySerializer], responses=ReverseGeocodeSerializer)
    def get(self, request):
        query = ReverseGeocodeQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        label = reverse_geocode(query.validated_data["lat"], query.validated_data["lng"])
        return Response(
            ReverseGeocodeSerializer(
                {"label": label, "attribution": settings.GEOCODER_ATTRIBUTION}
            ).data
        )
