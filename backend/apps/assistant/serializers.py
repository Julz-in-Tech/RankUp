from rest_framework import serializers

from apps.core.serializers import StrictInputSerializer

MAX_MESSAGES = 12
MAX_CHARS = 1000


class _MessageSerializer(StrictInputSerializer):
    role = serializers.ChoiceField(choices=["user", "assistant"])
    content = serializers.CharField(max_length=MAX_CHARS, trim_whitespace=True)


class _PointSerializer(StrictInputSerializer):
    lat = serializers.FloatField(min_value=-35, max_value=-15)
    lng = serializers.FloatField(min_value=10, max_value=41)


class ChatInputSerializer(StrictInputSerializer):
    # The conversation so far (kept only in the user's browser), ending with their question.
    messages = _MessageSerializer(many=True, min_length=1, max_length=MAX_MESSAGES)
    # Optional starting point the user chose in the app (Nearby / "Use my location").
    origin = _PointSerializer(required=False)

    def validate_messages(self, messages):
        if messages[-1]["role"] != "user":
            raise serializers.ValidationError("The last message must be from the user.")
        if messages[0]["role"] != "user":
            raise serializers.ValidationError("The conversation must start with the user.")
        return messages


class _PlaceLinkSerializer(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField()


class ChatReplySerializer(serializers.Serializer):
    reply = serializers.CharField()
    places = _PlaceLinkSerializer(many=True)


class AssistantStatusSerializer(serializers.Serializer):
    # "ai": answers by Claude (messages go to Anthropic).
    # "basic": no-AI mode, nothing leaves RankUp.
    mode = serializers.ChoiceField(choices=["ai", "basic"])
