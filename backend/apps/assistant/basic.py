"""The assistant's no-AI mode ("basic"): answers from RankUp's database by pattern
matching, with no external service (docs/features/16-…, decision D20).

Used whenever no ANTHROPIC_API_KEY is set. It understands a few kinds of question:
  - a taxi to somewhere   "Where can I catch a taxi to Rosebank?"
  - transport near me     "Which taxi ranks are near me?"
  - where a place is      "Where is Bree taxi rank?"
  - common questions      timetables, paying, how ranks work, fares, safety
Anything else gets a short list of questions it can answer. Messages never
leave RankUp in this mode.
"""

import re

from apps.assistant.tools import MAX_RESULTS, NEARBY_RADIUS_M, _place, find_places, find_taxi_routes
from apps.places.selectors import nearby_places

TRUSTED = {"Verified by RankUp", "Official information"}
CONFIRM = "Always confirm the destination with the driver or a rank marshal before you get in."

HELP = (
    "I can help with questions like:\n"
    "- Where can I catch a taxi to Rosebank?\n"
    "- Which taxi ranks are near me?\n"
    "- Where is Bree taxi rank?\n"
    "- How do taxi ranks work?"
)

# Words around a destination or place name that aren't part of it.
_FILLER = re.compile(
    r"\b(please|pls|plz|from here|today|now|tonight|tomorrow|right now|thanks|thank you)\b", re.I
)
_ROUTE = re.compile(
    r"\b(?:taxi|taxis|transport|bus|ride|lift|get|go|going|travel|catch)\b.*?\bto\s+(?:the\s+)?(?P<dest>[a-z][\w\s'-]*)",
    re.I,
)
_WHERE = re.compile(
    r"\b(?:where is|where's|wheres|find|show me|locate)\s+(?:the\s+)?(?P<name>[\w\s'-]+)", re.I
)
_NEAR = re.compile(
    r"\b(near me|nearby|near by|close to me|closest|nearest|around me|around here)\b", re.I
)

# "near me" questions: which transport types the user means.
_NEAR_KINDS = [
    (
        re.compile(r"\b(rank|ranks|taxi|taxis|minibus)\b", re.I),
        ["taxi_rank", "taxi_stop"],
        "taxi ranks",
    ),
    (
        re.compile(r"\b(gautrain)\b", re.I),
        ["gautrain_station", "gautrain_bus_stop"],
        "Gautrain stops",
    ),
    (
        re.compile(r"\b(rea vaya|brt|bus|buses)\b", re.I),
        ["bus_station", "bus_stop", "long_distance_bus_terminal"],
        "bus stops and stations",
    ),
    (
        re.compile(r"\b(train|trains|rail|metrorail|station)\b", re.I),
        ["rail_station", "gautrain_station"],
        "train stations",
    ),
]

# Common questions. Same general guidance as the Help & FAQ page: no routes,
# fares, lanes or timetables are claimed here.
_TOPICS = [
    (
        re.compile(
            r"\b(danger|unsafe|emergency|help me|robbed|attacked|police|scared|afraid)\b", re.I
        ),
        "If you are in danger, contact the police or emergency services straight away and move to a busy, "
        "well-lit place. RankUp is not an emergency service. The Emergency button at the top of the app has more.",
    ),
    (
        re.compile(r"\b(fare|fares|price|prices|cost|costs|how much)\b", re.I),
        "RankUp doesn't have checked fares yet, because taxi fares differ by route and change over time. "
        "Ask the driver or a rank marshal, and keep small change ready: most minibus taxis only take cash.",
    ),
    (
        re.compile(r"\b(cash|card|pay|paying|payment|travel card)\b", re.I),
        "Most minibus taxis in South Africa only take cash, so keep small change ready before you get in.",
    ),
    (
        re.compile(
            r"\b(timetable|timetables|schedule|what time|when do|when does|how often)\b", re.I
        ),
        "Taxis don't follow a timetable. They usually leave once they're full. In peak hours (about 6–9 AM "
        "and 4–7 PM) they fill up quickly and leave often; outside those times you may wait longer.",
    ),
    (
        re.compile(r"\b(hand signal|hand signals|signal|stop a taxi|wave)\b", re.I),
        "RankUp doesn't show hand signals yet: the same signal can mean different places in different areas, "
        "so we only add them once they've been checked locally. Until then, ask a marshal or the driver.",
    ),
    (
        re.compile(
            r"\b(how do (taxi )?ranks work|how does a rank work|what is a (taxi )?rank|marshal|queue|lane)\b",
            re.I,
        ),
        "Minibus taxis usually leave the rank once they're full. Larger ranks have marshals who can show you "
        "the right queue for where you're going. " + CONFIRM,
    ),
    (
        re.compile(r"\b(which taxi|what taxi|right taxi)\b", re.I),
        "Look for signs at the rank or listen for marshals calling out destinations, or ask a marshal or "
        "driver which lane goes to your destination. Tell me where you're going and I'll check which ranks "
        "we know have taxis there. " + CONFIRM,
    ),
]
_HELLO = re.compile(
    r"^\s*(hi|hello|hey|howzit|sawubona|dumela|molo|good (morning|afternoon|evening))\b", re.I
)
_THANKS = re.compile(r"^\s*(thanks|thank you|thx|ok|okay|cool|great)\b", re.I)


def _clean(text):
    text = _FILLER.sub(" ", text)
    text = re.sub(r"[?.!,]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _routes_for(destination):
    """Routes for the destination, also trying its single words ("Rosebank Mall" → "Rosebank")."""
    candidates = [destination] + sorted(
        (w for w in destination.split() if len(w) >= 4), key=len, reverse=True
    )
    for candidate in candidates:
        result = find_taxi_routes(candidate)
        if result["routes"]:
            return result
    return {"routes": []}


def _route_reply(destination):
    result = _routes_for(destination)
    routes = result["routes"]
    if not routes:
        places = find_places(destination)["places"]
        text = (
            f"RankUp doesn't have a taxi route to {destination} recorded yet. "
            "Ask a rank marshal at your nearest rank which queue goes there."
        )
        if places:
            text += "\n\nRankUp knows these places there:\n" + "\n".join(
                f"- {p['name']}" for p in places
            )
        return text, places

    lines = []
    for route in routes:
        rank = route["from_rank"]
        line = f"- {rank['name']}"
        if rank.get("address"):
            line += f" ({rank['address']})"
        if route["reliability"] not in TRUSTED:
            line += ": reported to us, not confirmed yet"
        lines.append(line)
    label = routes[0]["destination"]
    text = f"Taxis to {label} leave from:\n" + "\n".join(lines)
    if any(r["reliability"] not in TRUSTED for r in routes):
        text += (
            "\n\nSome of this hasn't been confirmed yet, so ask a rank marshal when you get there."
        )
    text += "\n\n" + CONFIRM
    return text, [route["from_rank"] for route in routes]


def _near_reply(text, origin):
    if origin is None:
        return (
            'I don\'t know where you are yet. Tap "Use my location" on Nearby Transport (or search for your '
            "area there), then ask me again.",
            [],
        )
    codes, label = None, "transport"
    for pattern, kind_codes, kind_label in _NEAR_KINDS:
        if pattern.search(text):
            codes, label = kind_codes, kind_label
            break
    found = nearby_places(
        lat=origin[0], lng=origin[1], radius_m=NEARBY_RADIUS_M, category_codes=codes
    )
    places = [_place(p) for p in found[:MAX_RESULTS]]
    if not places:
        return f"RankUp doesn't have any {label} within 5 km of your starting point yet.", []
    lines = []
    for p in places:
        line = f"- {p['name']} ({p['type']}), {_distance(p.get('distance_m'))}"
        if p["reliability"] not in TRUSTED:
            line += ", not confirmed yet"
        lines.append(line)
    return f"Closest {label} to your starting point:\n" + "\n".join(lines), places


def _where_reply(name):
    places = find_places(name)["places"]
    if not places:
        return (
            f'I couldn\'t find "{name}" in RankUp yet. Try another spelling, or search on Nearby Transport.',
            [],
        )
    lines = []
    for p in places:
        where = p.get("address") or ("location not mapped yet" if not p["on_map"] else "")
        lines.append(f"- {p['name']} ({p['type']})" + (f": {where}" if where else ""))
    return "Here's what I found (tap one for the map and directions):\n" + "\n".join(lines), places


def _distance(metres):
    if metres is None:
        return "distance unknown"
    return f"{metres} m away" if metres < 1000 else f"{metres / 1000:.1f} km away"


def answer(conversation, origin=None):
    """Same contract as service.answer: returns (reply_text, {place_id: name})."""
    question = conversation[-1]["content"]
    reply, places = _reply(question, origin)
    return reply, {p["place_id"]: p["name"] for p in places}


def _reply(question, origin):
    # Safety first: a person in danger gets the emergency guidance, whatever else they asked.
    danger_pattern, danger_text = _TOPICS[0]
    if danger_pattern.search(question):
        return danger_text, []

    # Fares before routes: "How much is a taxi to town?" is a fare question.
    fares_pattern, fares_text = _TOPICS[1]
    if fares_pattern.search(question):
        return fares_text, []

    if match := _ROUTE.search(question):
        destination = _clean(match.group("dest"))
        if destination:
            return _route_reply(destination)

    if _NEAR.search(question):
        return _near_reply(question, origin)

    if match := _WHERE.search(question):
        name = _clean(match.group("name"))
        if len(name) >= 2:
            return _where_reply(name)

    for pattern, text in _TOPICS[1:]:
        if pattern.search(question):
            return text, []

    if _HELLO.search(question):
        return "Hi! I'm RankUp's assistant. " + HELP, []
    if _THANKS.search(question):
        return "You're welcome. Travel safely!", []

    # Last try: maybe they just typed a place name ("Bree", "Park Station").
    cleaned = _clean(question)
    if 2 <= len(cleaned) <= 40:
        places = find_places(cleaned)["places"]
        if places:
            return _where_reply(cleaned)

    return "Sorry, I didn't understand that. " + HELP, []
