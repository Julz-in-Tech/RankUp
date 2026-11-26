from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.accounts.models import SavedPlace, User, UserSession
from apps.core.serializers import LatLngField, StrictInputSerializer


class RegisterSerializer(StrictInputSerializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(
        min_length=12, max_length=128, trim_whitespace=False, write_only=True
    )
    display_name = serializers.CharField(max_length=50, required=False, allow_blank=True)


class LoginSerializer(StrictInputSerializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class TokenSerializer(StrictInputSerializer):
    token = serializers.CharField(max_length=300)


class EmailSerializer(StrictInputSerializer):
    email = serializers.EmailField(max_length=254)


class ResetConfirmSerializer(StrictInputSerializer):
    uid = serializers.CharField(max_length=64)
    token = serializers.CharField(max_length=100)
    new_password = serializers.CharField(
        min_length=12, max_length=128, trim_whitespace=False, write_only=True
    )


class ChangePasswordSerializer(StrictInputSerializer):
    current_password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)
    new_password = serializers.CharField(
        min_length=12, max_length=128, trim_whitespace=False, write_only=True
    )


class PasswordSerializer(StrictInputSerializer):
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class ProfileUpdateSerializer(StrictInputSerializer):
    """Only the display name can be changed here (role and email never: mass-assignment)."""

    display_name = serializers.CharField(max_length=50, allow_blank=True)


class MfaCodeSerializer(StrictInputSerializer):
    code = serializers.RegexField(r"^\d{6}$", required=False)
    recovery_code = serializers.RegexField(r"^[A-Za-z0-9-]{8,20}$", required=False)

    def validate(self, attrs):
        if bool(attrs.get("code")) == bool(attrs.get("recovery_code")):
            raise serializers.ValidationError("Send either a 6-digit code or a recovery code.")
        return attrs


class MfaConfirmSerializer(StrictInputSerializer):
    code = serializers.RegexField(r"^\d{6}$")


# --- Output ---------------------------------------------------------------------------


class SessionUserSerializer(serializers.ModelSerializer):
    email_verified = serializers.SerializerMethodField()
    mfa_verified = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "display_name",
            "role",
            "email_verified",
            "mfa_enabled",
            "mfa_verified",
        ]

    def get_email_verified(self, obj) -> bool:
        return obj.email_verified_at is not None

    def get_mfa_verified(self, obj) -> bool:
        request = self.context.get("request")
        return bool(request and request.session.get("mfa_verified") is True)


class LoginResultSerializer(serializers.Serializer):
    """Staff must still pass MFA (`mfa_required`).

    `mfa_setup_required` means they must enrol first.
    """

    mfa_required = serializers.BooleanField()
    mfa_setup_required = serializers.BooleanField()
    user = SessionUserSerializer()


class MessageSerializer(serializers.Serializer):
    detail = serializers.CharField()


class SessionSerializer(serializers.ModelSerializer):
    current = serializers.SerializerMethodField()

    class Meta:
        model = UserSession
        fields = ["id", "created_at", "last_seen_at", "user_agent_summary", "ip_prefix", "current"]

    def get_current(self, obj) -> bool:
        return obj.pk == self.context.get("current_id")


class MfaSetupSerializer(serializers.Serializer):
    secret = serializers.CharField(
        help_text="Type this into your authenticator app if you can't scan."
    )
    otpauth_url = serializers.CharField(
        help_text="Open or scan this to add RankUp to an authenticator app."
    )


class RecoveryCodesSerializer(serializers.Serializer):
    recovery_codes = serializers.ListField(child=serializers.CharField())


class SavedPlaceInputSerializer(StrictInputSerializer):
    label = serializers.CharField(max_length=60)
    place_id = serializers.UUIDField(required=False)
    area_id = serializers.UUIDField(required=False)

    def validate(self, attrs):
        if bool(attrs.get("place_id")) == bool(attrs.get("area_id")):
            raise serializers.ValidationError("Save either a place or an area.")
        return attrs


class SavedPlaceUpdateSerializer(StrictInputSerializer):
    label = serializers.CharField(max_length=60)


class _NamedRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class _PointSerializer(serializers.Serializer):
    lat = serializers.FloatField()
    lng = serializers.FloatField()


class SavedPlaceSerializer(serializers.ModelSerializer):
    place = serializers.SerializerMethodField()
    area = serializers.SerializerMethodField()
    location = serializers.SerializerMethodField()

    class Meta:
        model = SavedPlace
        fields = ["id", "label", "place", "area", "location", "created_at"]

    @extend_schema_field(_NamedRefSerializer(allow_null=True))
    def get_place(self, obj):
        return {"id": str(obj.place.id), "name": obj.place.name} if obj.place else None

    @extend_schema_field(_NamedRefSerializer(allow_null=True))
    def get_area(self, obj):
        return {"id": str(obj.area.id), "name": obj.area.name} if obj.area else None

    @extend_schema_field(_PointSerializer(allow_null=True))
    def get_location(self, obj):
        point = (
            obj.location
            or (obj.place.location if obj.place else None)
            or (obj.area.centroid if obj.area else None)
        )
        return LatLngField().to_representation(point) if point else None


class MyReportSerializer(serializers.Serializer):
    """A user's own report: status only, never moderator notes (features/08)."""

    id = serializers.UUIDField()
    report_type = serializers.CharField()
    report_type_label = serializers.CharField(source="get_report_type_display")
    description = serializers.CharField()
    status = serializers.CharField()
    status_label = serializers.CharField(source="get_status_display")
    created_at = serializers.DateTimeField()
