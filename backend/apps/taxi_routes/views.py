from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import OpenUnlessSignInRequired
from apps.places.selectors import public_places
from apps.taxi_routes.selectors import public_routes, routes_from_place, search_routes
from apps.taxi_routes.serializers import RouteSearchQuerySerializer, RouteSerializer

MAX_RESULTS = 50


class RouteSearchView(APIView):
    """GET /routes/search?to_q=Rosebank[&from_lat=&from_lng=] — the route finder.

    The start point is used for this query only and never stored.
    """

    permission_classes = [OpenUnlessSignInRequired]
    throttle_scope = "places"

    @extend_schema(parameters=[RouteSearchQuerySerializer], responses=RouteSerializer(many=True))
    def get(self, request):
        query = RouteSearchQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        data = query.validated_data
        routes = search_routes(
            to_text=data["to_q"],
            lat=data.get("from_lat"),
            lng=data.get("from_lng"),
            radius_m=data["radius_m"],
        )[:MAX_RESULTS]
        return Response(RouteSerializer(routes, many=True).data)


class RouteDetailView(APIView):
    """GET /routes/{id}"""

    permission_classes = [OpenUnlessSignInRequired]
    throttle_scope = "places"

    @extend_schema(responses=RouteSerializer)
    def get(self, request, route_id):
        return Response(RouteSerializer(get_object_or_404(public_routes(), id=route_id)).data)


class PlaceRoutesView(APIView):
    """GET /places/{id}/routes — routes that start at this rank."""

    permission_classes = [OpenUnlessSignInRequired]
    throttle_scope = "places"

    @extend_schema(responses=RouteSerializer(many=True))
    def get(self, request, place_id):
        place = get_object_or_404(public_places(), id=place_id)
        return Response(RouteSerializer(routes_from_place(place), many=True).data)
