"""The assistant's tools: read-only lookups in RankUp's own database (docs/features/16-…).

The model can ONLY learn transport facts through these, so every answer is
grounded in sourced, labelled records. Results carry each record's verification
label so the model can say when something isn't confirmed. They never include
the user's coordinates (only distances), so the model never sees where they are.
"""

from apps.places.models import TransportCategory
from apps.places.selectors import nearby_places, search_places
from apps.taxi_routes.selectors import routes_to

MAX_RESULTS = 5
NEARBY_RADIUS_M = 5_000


def _place(place):
    return {
        "place_id": str(place.id),
        "name": place.name,
        "type": place.category.name,
        "address": place.address_text or None,
        "reliability": place.get_verification_status_display(),
        "on_map": place.location is not None,
        **({"distance_m": round(place.distance.m)} if getattr(place, "distance", None) else {}),
    }


def find_taxi_routes(destination, origin=None):
    routes = list(routes_to(destination)[:MAX_RESULTS])
    if not routes:
        return {"routes": [], "note": f"RankUp has no taxi route recorded to '{destination}' yet."}
    return {
        "routes": [
            {
                "destination": route.destination_label,
                "from_rank": _place(route.origin_place),
                "reliability": route.get_verification_status_display(),
                "source": route.source.name,
                "instructions": route.passenger_instructions or None,
            }
            for route in routes
        ]
    }


def find_places(query, origin=None):
    kwargs = {"lat": origin[0], "lng": origin[1]} if origin else {}
    places = list(search_places(query=query, **kwargs)[:MAX_RESULTS])
    return (
        {"places": [_place(p) for p in places]} if places else {"places": [], "note": "No match."}
    )


def nearby_transport(category, origin=None):
    if origin is None:
        return {
            "error": "The user hasn't shared a starting point. Ask them to tap 'Use my location' "
            "on Nearby Transport, or to name the area they're in."
        }
    codes = None if category == "any" else [category]
    places = list(
        nearby_places(lat=origin[0], lng=origin[1], radius_m=NEARBY_RADIUS_M, category_codes=codes)[
            :MAX_RESULTS
        ]
    )
    return {"within_m": NEARBY_RADIUS_M, "places": [_place(p) for p in places]}


HANDLERS = {
    "find_taxi_routes": lambda args, origin: find_taxi_routes(args["destination"], origin),
    "search_places": lambda args, origin: find_places(args["query"], origin),
    "nearby_transport": lambda args, origin: nearby_transport(args["category"], origin),
}


def tool_definitions():
    """Tool schemas sent to the model (strict: arguments always match the schema)."""
    categories = sorted(TransportCategory.objects.values_list("code", flat=True))
    return [
        {
            "name": "find_taxi_routes",
            "description": "Find taxi ranks that have minibus taxis going to a destination (suburb, area or landmark). Returns each route's starting rank and how reliable the information is.",
            "strict": True,
            "input_schema": {
                "type": "object",
                "properties": {
                    "destination": {
                        "type": "string",
                        "description": "Where the user wants to go, e.g. 'Rosebank'.",
                    }
                },
                "required": ["destination"],
                "additionalProperties": False,
            },
        },
        {
            "name": "search_places",
            "description": "Search RankUp's transport places (taxi ranks, bus and train stations, Gautrain, Rea Vaya) by name or area.",
            "strict": True,
            "input_schema": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "A place name or area, e.g. 'Bree' or 'Park Station'.",
                    }
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
        {
            "name": "nearby_transport",
            "description": "Transport closest to the user's chosen starting point (within 5 km), closest first. Only works if the user has shared a starting point in the app.",
            "strict": True,
            "input_schema": {
                "type": "object",
                "properties": {"category": {"type": "string", "enum": ["any", *categories]}},
                "required": ["category"],
                "additionalProperties": False,
            },
        },
    ]
