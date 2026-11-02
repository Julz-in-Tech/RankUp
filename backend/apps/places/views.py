from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.places.models import TransportCategory
from apps.places.selectors import nearby_places, public_places, search_places
from apps.places.serializers import (
    CategorySerializer,
    NearbyQuerySerializer,
    PaginatedPlaceListSerializer,
    PlaceDetailSerializer,
    PlaceSerializer,
    SearchQuerySerializer,
)


class CategoryListView(APIView):
    """GET /categories — transport types and their icons."""

    permission_classes = [AllowAny]

    @extend_schema(responses=CategorySerializer(many=True))
    def get(self, request):
        return Response(CategorySerializer(TransportCategory.objects.all(), many=True).data)


class _PaginatedPlacesView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "places"

    def paginated(self, queryset):
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, self.request, view=self)
        return paginator.get_paginated_response(PlaceSerializer(page, many=True).data)


class NearbyPlacesView(_PaginatedPlacesView):
    """GET /places/nearby — places near a point, closest first.

    Privacy: the coordinates are used for this query only. They are never saved,
    and the log filter removes them from request logs.
    """

    @extend_schema(parameters=[NearbyQuerySerializer], responses=PaginatedPlaceListSerializer)
    def get(self, request):
        query = NearbyQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        data = query.validated_data
        return self.paginated(
            nearby_places(
                lat=data["lat"],
                lng=data["lng"],
                radius_m=data["radius_m"],
                category_codes=data.get("categories"),
            )
        )


class SearchPlacesView(_PaginatedPlacesView):
    """GET /places/search?q= — by name, alias or area."""

    throttle_scope = "search"

    @extend_schema(parameters=[SearchQuerySerializer], responses=PaginatedPlaceListSerializer)
    def get(self, request):
        query = SearchQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        data = query.validated_data
        return self.paginated(
            search_places(
                query=data["q"],
                lat=data.get("lat"),
                lng=data.get("lng"),
                radius_m=data.get("radius_m"),
                category_codes=data.get("categories"),
            )
        )


class PlaceDetailView(APIView):
    """GET /places/{id} — unpublished or deleted places return 404."""

    permission_classes = [AllowAny]
    throttle_scope = "places"

    @extend_schema(responses=PlaceDetailSerializer)
    def get(self, request, place_id):
        place = get_object_or_404(public_places(), id=place_id)
        return Response(PlaceDetailSerializer(place).data)
