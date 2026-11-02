import re

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.core.serializers import LatLngField, VerificationSerializer
from apps.core.verification import VerificationStatus
from apps.geo.serializers import AreaSummarySerializer
from apps.places.models import TransportCategory, TransportPlace
from apps.places.selectors import known_category_codes

MAX_RADIUS_M = 50_000
_CODE = re.compile(r"^[a-z_]{1,40}$")

# --- Query-string input --------------------------------------------------------------


class CategoryCodesField(serializers.CharField):
    """Comma-separated category codes, e.g. "taxi_rank,bus_stop". Unknown codes → 400."""

    def __init__(self, **kwargs):
        kwargs.setdefault("required", False)
        kwargs.setdefault("max_length", 400)
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        value = super().to_internal_value(data)
        codes = [code.strip() for code in value.split(",") if code.strip()]
        if not all(_CODE.match(code) for code in codes):
            raise serializers.ValidationError("Use category codes such as taxi_rank,bus_stop.")
        unknown = sorted(set(codes) - known_category_codes(codes))
        if unknown:
            raise serializers.ValidationError(f"Unknown categories: {', '.join(unknown)}.")
        return codes


class _LocationQuery(serializers.Serializer):
    # Bounds cover Southern Africa. Anything else is a mistake or abuse.
    lat = serializers.FloatField(min_value=-35, max_value=-15)
    lng = serializers.FloatField(min_value=10, max_value=41)
    radius_m = serializers.IntegerField(min_value=100, max_value=MAX_RADIUS_M, default=5000)
    categories = CategoryCodesField()


class NearbyQuerySerializer(_LocationQuery):
    page = serializers.IntegerField(required=False, min_value=1)
    page_size = serializers.IntegerField(required=False, min_value=1)


class SearchQuerySerializer(_LocationQuery):
    q = serializers.CharField(min_length=2, max_length=100)
    lat = serializers.FloatField(min_value=-35, max_value=-15, required=False)
    lng = serializers.FloatField(min_value=10, max_value=41, required=False)
    radius_m = serializers.IntegerField(min_value=100, max_value=MAX_RADIUS_M, required=False)
    page = serializers.IntegerField(required=False, min_value=1)
    page_size = serializers.IntegerField(required=False, min_value=1)

    def validate(self, attrs):
        if ("lat" in attrs) != ("lng" in attrs):
            raise serializers.ValidationError("Send both lat and lng, or neither.")
        if "radius_m" in attrs and "lat" not in attrs:
            raise serializers.ValidationError("radius_m needs lat and lng.")
        return attrs


# --- Output --------------------------------------------------------------------------


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = TransportCategory
        fields = ["code", "name", "icon_key"]


class PlaceSerializer(serializers.ModelSerializer):
    category = CategorySerializer()
    area = AreaSummarySerializer(allow_null=True)
    # null for a place whose location hasn't been mapped yet.
    location = LatLngField(allow_null=True)
    distance_m = serializers.SerializerMethodField()
    verification = VerificationSerializer(source="*", read_only=True)

    class Meta:
        model = TransportPlace
        fields = [
            "id",
            "name",
            "category",
            "area",
            "address_text",
            "location",
            "distance_m",
            "status",
            "verification",
        ]

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_distance_m(self, obj):
        distance = getattr(obj, "distance", None)
        return round(distance.m) if distance is not None else None


class PaginatedPlaceListSerializer(serializers.Serializer):
    """Response shape of the paginated place endpoints (for the API schema)."""

    count = serializers.IntegerField()
    page = serializers.IntegerField()
    page_size = serializers.IntegerField()
    results = PlaceSerializer(many=True)


TRUSTED_STATUSES = {VerificationStatus.VERIFIED, VerificationStatus.OFFICIAL}


class PlaceDetailSerializer(PlaceSerializer):
    class Meta(PlaceSerializer.Meta):
        fields = PlaceSerializer.Meta.fields + [
            "description",
            "operating_hours",
            "contact_phone",
            "website",
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Hours and contact details are only shown when someone has checked them.
        if instance.verification_status not in TRUSTED_STATUSES:
            data.update(operating_hours=None, contact_phone="", website="")
        return data
