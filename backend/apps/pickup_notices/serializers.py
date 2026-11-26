from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.core.serializers import LatLngField, VerificationSerializer
from apps.pickup_notices.models import EhailingService, PickupNotice


class NoticeQuerySerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-35, max_value=-15, required=False)
    lng = serializers.FloatField(min_value=10, max_value=41, required=False)
    radius_m = serializers.IntegerField(min_value=100, max_value=50_000, default=10_000)
    area_id = serializers.UUIDField(required=False)
    service = serializers.RegexField(r"^[a-z_]{1,20}$", required=False)
    type = serializers.ChoiceField(choices=PickupNotice.NoticeType.choices, required=False)

    def validate(self, attrs):
        if ("lat" in attrs) != ("lng" in attrs):
            raise serializers.ValidationError("Send both lat and lng, or neither.")
        return attrs


class EhailingServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = EhailingService
        fields = ["code", "name"]


class PlaceRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class PickupNoticeSerializer(serializers.ModelSerializer):
    notice_type_label = serializers.CharField(source="get_notice_type_display")
    place = PlaceRefSerializer(allow_null=True)
    location = LatLngField(allow_null=True)
    services = EhailingServiceSerializer(many=True)
    distance_m = serializers.SerializerMethodField()
    verification = VerificationSerializer(source="*", read_only=True)

    class Meta:
        model = PickupNotice
        fields = [
            "id",
            "notice_type",
            "notice_type_label",
            "title",
            "description",
            "alternative_pickup",
            "place",
            "location",
            "services",
            "reported_at",
            "expires_at",
            "distance_m",
            "verification",
        ]

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_distance_m(self, obj):
        distance = getattr(obj, "distance", None)
        return round(distance.m) if distance is not None else None
