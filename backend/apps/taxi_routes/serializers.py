from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.core.serializers import LatLngField, VerificationSerializer
from apps.places.models import TransportPlace
from apps.taxi_routes.models import TaxiRoute

# Shown with every route (features/04 "Rules and safeguards").
ROUTE_NOTE = "Routes can change. Always confirm the destination with the driver before you get in."


class RouteSearchQuerySerializer(serializers.Serializer):
    to_q = serializers.CharField(min_length=2, max_length=100)
    from_lat = serializers.FloatField(min_value=-35, max_value=-15, required=False)
    from_lng = serializers.FloatField(min_value=10, max_value=41, required=False)
    radius_m = serializers.IntegerField(min_value=500, max_value=20_000, default=3000)

    def validate(self, attrs):
        if ("from_lat" in attrs) != ("from_lng" in attrs):
            raise serializers.ValidationError("Send both from_lat and from_lng, or neither.")
        return attrs


class RouteOriginSerializer(serializers.ModelSerializer):
    location = LatLngField(allow_null=True)

    class Meta:
        model = TransportPlace
        fields = ["id", "name", "address_text", "location"]


class RouteSerializer(serializers.ModelSerializer):
    origin = RouteOriginSerializer(source="origin_place")
    destination_area = serializers.CharField(
        source="destination_area.name", allow_null=True, default=None
    )
    distance_m = serializers.SerializerMethodField(help_text="From the start point to the rank.")
    note = serializers.SerializerMethodField()
    verification = VerificationSerializer(source="*", read_only=True)

    class Meta:
        model = TaxiRoute
        fields = [
            "id",
            "origin",
            "destination_label",
            "destination_area",
            "direction_notes",
            "passenger_instructions",
            "distance_m",
            "note",
            "verification",
        ]

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_distance_m(self, obj):
        distance = getattr(obj, "distance", None)
        return round(distance.m) if distance is not None else None

    def get_note(self, obj) -> str:
        return ROUTE_NOTE
