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
