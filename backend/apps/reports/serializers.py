from rest_framework import serializers

from apps.core.serializers import StrictInputSerializer
from apps.reports.models import Report


class LatLngInputSerializer(StrictInputSerializer):
    lat = serializers.FloatField(min_value=-35, max_value=-15)
    lng = serializers.FloatField(min_value=10, max_value=41)


class ReportInputSerializer(StrictInputSerializer):
    report_type = serializers.ChoiceField(choices=Report.ReportType.choices)
    target_type = serializers.ChoiceField(choices=Report.TargetType.choices, required=False)
    target_id = serializers.UUIDField(required=False)
    description = serializers.CharField(min_length=10, max_length=2000, trim_whitespace=True)
    location = LatLngInputSerializer(required=False)


class ReportCreatedSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    status = serializers.CharField()
