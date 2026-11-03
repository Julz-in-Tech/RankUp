import math

from rest_framework import serializers

from apps.core.serializers import LatLngField
from apps.geo.models import Area


class AreaSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Area
        fields = ["id", "name"]


class AreaSerializer(serializers.ModelSerializer):
    centroid = LatLngField()

    class Meta:
        model = Area
        fields = ["id", "name", "kind", "municipality", "province", "centroid"]


class AreaSearchQuerySerializer(serializers.Serializer):
    q = serializers.CharField(min_length=2, max_length=100, trim_whitespace=True)


# --- Walking directions ---------------------------------------------------------------

# Longest straight-line walk we route (km). Further than this, walking isn't the answer.
MAX_WALK_KM = 20


def _straight_line_km(a, b):
    """Haversine distance between two (lat, lng) points, in kilometres."""
    lat1, lng1, lat2, lng2 = map(math.radians, (*a, *b))
    h = (
        math.sin((lat2 - lat1) / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    )
    return 2 * 6371 * math.asin(math.sqrt(h))


class WalkingDirectionsQuerySerializer(serializers.Serializer):
    # Bounds cover Southern Africa, as for nearby search.
    from_lat = serializers.FloatField(min_value=-35, max_value=-15)
    from_lng = serializers.FloatField(min_value=10, max_value=41)
    to_lat = serializers.FloatField(min_value=-35, max_value=-15)
    to_lng = serializers.FloatField(min_value=10, max_value=41)

    def validate(self, attrs):
        km = _straight_line_km(
            (attrs["from_lat"], attrs["from_lng"]), (attrs["to_lat"], attrs["to_lng"])
        )
        if km > MAX_WALK_KM:
            raise serializers.ValidationError(
                f"These places are more than {MAX_WALK_KM} km apart, too far to walk."
            )
        return attrs


class _PointSerializer(serializers.Serializer):
    lat = serializers.FloatField()
    lng = serializers.FloatField()


class _StepSerializer(serializers.Serializer):
    instruction = serializers.CharField()
    distance_m = serializers.IntegerField()
    location = _PointSerializer()


class WalkingRouteSerializer(serializers.Serializer):
    distance_m = serializers.IntegerField()
    duration_s = serializers.IntegerField()
    path = _PointSerializer(many=True)
    steps = _StepSerializer(many=True)
    attribution = serializers.CharField()


# --- Reverse geocoding (coordinates → address) --------------------------------------


class ReverseGeocodeQuerySerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-35, max_value=-15)
    lng = serializers.FloatField(min_value=10, max_value=41)


class ReverseGeocodeSerializer(serializers.Serializer):
    label = serializers.CharField()
    attribution = serializers.CharField()
