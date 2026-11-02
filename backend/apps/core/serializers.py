from collections.abc import Mapping

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.core.models import DataSource


@extend_schema_field(
    {
        "type": "object",
        "required": ["lat", "lng"],
        "properties": {"lat": {"type": "number"}, "lng": {"type": "number"}},
    }
)
class LatLngField(serializers.Field):
    """A PostGIS point as {"lat": ..., "lng": ...} (read-only)."""

    def __init__(self, **kwargs):
        kwargs["read_only"] = True
        super().__init__(**kwargs)

    def to_representation(self, value):
        # PostGIS stores points as (x=longitude, y=latitude).
        return {"lat": round(value.y, 6), "lng": round(value.x, 6)}


class StrictInputSerializer(serializers.Serializer):
    """Base class for every serializer that reads a request body.

    Any field the client sends that is not a writable field on the serializer is
    rejected with 400 instead of silently ignored. This blocks mass assignment
    (e.g. sending {"role": "admin"}) and catches frontend/backend contract drift.
    """

    def to_internal_value(self, data):
        if isinstance(data, Mapping):
            writable = {name for name, field in self.fields.items() if not field.read_only}
            unknown = sorted(set(data) - writable)
            if unknown:
                raise serializers.ValidationError({name: ["Unknown field."] for name in unknown})
        return super().to_internal_value(data)


class DataSourceSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = DataSource
        fields = ["name", "kind", "url"]


class VerificationSerializer(serializers.Serializer):
    """The `verification` object included in every transport record.

    Use on a model serializer as: verification = VerificationSerializer(source="*", read_only=True)
    """

    status = serializers.CharField(source="verification_status")
    status_label = serializers.CharField(source="get_verification_status_display")
    source = DataSourceSummarySerializer()
    last_verified_at = serializers.DateTimeField(allow_null=True)
    is_stale = serializers.BooleanField()
    is_dev_fixture = serializers.BooleanField()
