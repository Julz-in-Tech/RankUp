from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.alerts.models import AlertType, AlertVote, CommunityAlert
from apps.core.serializers import LatLngField, StrictInputSerializer
from apps.core.verification import VerificationStatus
from apps.reports.serializers import LatLngInputSerializer


class AlertQuerySerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-35, max_value=-15)
    lng = serializers.FloatField(min_value=10, max_value=41)
    radius_m = serializers.IntegerField(min_value=500, max_value=50_000, default=10_000)


class AlertInputSerializer(StrictInputSerializer):
    alert_type = serializers.ChoiceField(choices=AlertType.choices)
    location = LatLngInputSerializer()


class AlertVoteInputSerializer(StrictInputSerializer):
    vote = serializers.ChoiceField(choices=AlertVote.Vote.choices)


class AlertTypeSerializer(serializers.Serializer):
    code = serializers.CharField()
    label = serializers.CharField()


class AlertSerializer(serializers.ModelSerializer):
    alert_type_label = serializers.CharField(source="get_alert_type_display")
    # Rounded to ~200 m when it was saved.
    location = LatLngField()
    reported_at = serializers.DateTimeField(source="created_at")
    status_label = serializers.SerializerMethodField()
    distance_m = serializers.SerializerMethodField()

    class Meta:
        model = CommunityAlert
        fields = [
            "id",
            "alert_type",
            "alert_type_label",
            "location",
            "reported_at",
            "last_confirmed_at",
            "expires_at",
            "still_there_count",
            "gone_count",
            "status_label",
            "distance_m",
        ]

    def get_status_label(self, obj) -> str:
        return VerificationStatus.COMMUNITY_REPORTED.label

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_distance_m(self, obj):
        distance = getattr(obj, "distance", None)
        return round(distance.m) if distance is not None else None


class AlertReportedSerializer(serializers.Serializer):
    """created=false means the same thing was already reported nearby: your report confirmed it."""

    created = serializers.BooleanField()
    alert = AlertSerializer()
