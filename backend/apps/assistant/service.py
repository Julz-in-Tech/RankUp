"""The RankUp assistant: Claude answers questions using only RankUp's own data,
or, when no API key is set, the no-AI mode in basic.py.

Privacy (decision D20): the user's messages are sent to Anthropic's Claude API to
produce the answer. Nothing is stored by RankUp and message text is never logged.
The user's starting point is used only inside our own tools (Claude sees
distances, never coordinates).
"""

import json
import logging

import anthropic
from django.conf import settings
from rest_framework.exceptions import APIException

from apps.assistant import basic
from apps.assistant.tools import HANDLERS, tool_definitions

logger = logging.getLogger(__name__)

# A question needs a lookup or two; this caps cost and stops runaway loops.
MAX_TOOL_ROUNDS = 4

SYSTEM_PROMPT = """You are RankUp's assistant. RankUp helps people in Johannesburg, many of them new to the city and without a car, find taxi ranks and other transport and travel safely.

Ground every transport fact in a tool result. Taxi routes, ranks, stations and addresses come from find_taxi_routes, search_places and nearby_transport; if the tools return nothing, say RankUp doesn't have that information yet and suggest asking a rank marshal. Don't fill gaps from general knowledge: a wrong answer can send someone to the wrong taxi.

Every result has a "reliability" label. When it isn't "Verified by RankUp" or "Official information", say so plainly in simple words (for example "this was reported to us but hasn't been confirmed yet").

When you tell someone which taxi or rank to use, remind them to confirm the destination with the driver or a rank marshal before getting in.

RankUp has no verified fares, timetables, hand-signal meanings or emergency phone numbers yet, so don't give any; say they're coming. If someone is in danger, tell them to contact the police or emergency services straight away and move to a busy, well-lit place; RankUp is not an emergency service.

For questions unrelated to getting around, say briefly that you help with transport in Johannesburg.

Write plain text without markdown, in short simple English, usually under 120 words. Name ranks and places exactly as the tools give them, so the app can link to them."""


class AssistantUnavailable(APIException):
    status_code = 503
    default_detail = "The assistant isn't available right now. Try again in a moment."
    default_code = "assistant_unavailable"


_client = None


def get_client():
    global _client
    if _client is None:
        if not settings.ASSISTANT_ENABLED:
            raise AssistantUnavailable("The assistant isn't switched on yet.")
        # Credentials come from ANTHROPIC_API_KEY in the environment, never from code.
        _client = anthropic.Anthropic(timeout=60.0, max_retries=2)
    return _client


def run_tool(name, arguments, origin):
    handler = HANDLERS.get(name)
    if handler is None:
        return {"error": f"Unknown tool {name}."}, True
    try:
        return handler(arguments, origin), False
    except Exception:  # a tool bug must not break the chat; the model is told it failed
        logger.exception("Assistant tool %s failed", name)
        return {"error": "This lookup failed."}, True


def answer(conversation, origin=None):
    """Reply to the last user message.

    `conversation`: [{"role": "user"|"assistant", "content": str}, ...], ending with
    the user's message. `origin`: optional (lat, lng) the user chose in the app.
    Returns (reply_text, places_used) where places_used maps place_id → name.
    Without an API key this uses the no-AI mode (basic.py): nothing leaves RankUp.
    """
    if not settings.ASSISTANT_ENABLED:
        return basic.answer(conversation, origin)
    client = get_client()
    tools = tool_definitions()
    messages = [{"role": m["role"], "content": m["content"]} for m in conversation]
    places_used = {}

    for _ in range(MAX_TOOL_ROUNDS + 1):
        try:
            response = client.beta.messages.create(
                model=settings.ASSISTANT_MODEL,
                max_tokens=2048,  # short chat answers by design
                system=SYSTEM_PROMPT,
                tools=tools,
                messages=messages,
                output_config={"effort": "low"},  # quick everyday answers
                cache_control={
                    "type": "ephemeral"
                },  # system prompt + tools are identical every time
                # If a safety classifier declines, retry on Anthropic's recommended model.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            )
        except anthropic.APIStatusError as exc:
            logger.warning("Assistant API error %s", exc.status_code)
            raise AssistantUnavailable() from exc
        except anthropic.APIConnectionError as exc:
            logger.warning("Assistant API connection error")
            raise AssistantUnavailable() from exc

        if response.stop_reason == "refusal":
            return (
                "Sorry, I can't help with that one. I can help you find taxi ranks and transport in Johannesburg.",
                {},
            )

        tool_calls = [block for block in response.content if block.type == "tool_use"]
        if response.stop_reason != "tool_use" or not tool_calls:
            text = "\n\n".join(
                block.text for block in response.content if block.type == "text"
            ).strip()
            mentioned = {pid: name for pid, name in places_used.items() if name in text}
            return text or "Sorry, I couldn't find an answer. Try asking another way.", mentioned

        # Keep the whole assistant turn (thinking blocks included) and answer every tool call.
        messages.append({"role": "assistant", "content": response.content})
        results = []
        for call in tool_calls:
            output, failed = run_tool(call.name, call.input, origin)
            for place in _places_in(output):
                places_used[place["place_id"]] = place["name"]
            results.append(
                {
                    "type": "tool_result",
                    "tool_use_id": call.id,
                    "content": json.dumps(output),
                    "is_error": failed,
                }
            )
        messages.append({"role": "user", "content": results})

    return "Sorry, that took too many steps. Try asking a simpler question.", {}


def _places_in(output):
    """Every place mentioned in a tool result (so the reply can link to them)."""
    found = list(output.get("places", []))
    found += [route["from_rank"] for route in output.get("routes", [])]
    return found
