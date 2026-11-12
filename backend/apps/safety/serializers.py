from rest_framework import serializers

from apps.core.serializers import DataSourceSummarySerializer, LatLngField, VerificationSerializer
from apps.safety.models import EmergencyContact, SafetyNotice


class SafetyNoticeQuerySerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-35, max_value=-15, required=False)
    lng = serializers.FloatField(min_value=10, max_value=41, required=False)
    radius_m = serializers.IntegerField(min_value=100, max_value=50_000, default=20_000)
    area_id = serializers.UUIDField(required=False)

    def validate(self, attrs):
        if ("lat" in attrs) != ("lng" in attrs):
            raise serializers.ValidationError("Send both lat and lng, or neither.")
        return attrs


class SafetyNoticeSerializer(serializers.ModelSerializer):
    notice_type_label = serializers.CharField(source="get_notice_type_display")
    severity_label = serializers.CharField(source="get_severity_display")
    area = serializers.CharField(source="area.name", allow_null=True, default=None)
    # Already coarsened when saved (services.py): never an exact spot.
    location = LatLngField(source="display_location", allow_null=True)
    verification = VerificationSerializer(source="*", read_only=True)

    class Meta:
        model = SafetyNotice
        fields = [
            "id",
            "notice_type",
            "notice_type_label",
            "severity",
            "severity_label",
            "title",
            "body",
            "area",
            "location",
            "valid_from",
            "valid_until",
            "verification",
        ]


class EmergencyContactSerializer(serializers.ModelSerializer):
    source = DataSourceSummarySerializer()

    class Meta:
        model = EmergencyContact
        fields = ["id", "name", "phone", "description", "region", "source", "last_verified_at"]
