from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import OpenUnlessSignInRequired
from apps.assistant.serializers import (
    AssistantStatusSerializer,
    ChatInputSerializer,
    ChatReplySerializer,
)
from apps.assistant.service import answer


class AssistantChatView(APIView):
    """POST /assistant/chat — ask the RankUp assistant (docs/features/16-…).

    Stateless: the browser sends the conversation each time; nothing is stored,
    and message text is never logged.
    """

    permission_classes = [OpenUnlessSignInRequired]

    @property
    def throttle_scope(self):
        # AI answers cost money, so they get a tighter limit than the free no-AI mode.
        return "assistant" if settings.ASSISTANT_ENABLED else "assistant_basic"

    @extend_schema(request=ChatInputSerializer, responses=ChatReplySerializer)
    def post(self, request):
        data = ChatInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        origin = data.validated_data.get("origin")
        reply, places = answer(
            data.validated_data["messages"],
            origin=(origin["lat"], origin["lng"]) if origin else None,
        )
        return Response(
            ChatReplySerializer(
                {
                    "reply": reply,
                    "places": [{"id": pid, "name": name} for pid, name in places.items()],
                }
            ).data
        )


class AssistantStatusView(APIView):
    """GET /assistant/status — which mode the assistant is in, so the chat can say
    truthfully whether messages go to an AI service."""

    permission_classes = [AllowAny]

    @extend_schema(responses=AssistantStatusSerializer)
    def get(self, request):
        mode = "ai" if settings.ASSISTANT_ENABLED else "basic"
        return Response(AssistantStatusSerializer({"mode": mode}).data)
