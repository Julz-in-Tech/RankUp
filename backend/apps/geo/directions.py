"""Walking directions (docs/features/15-maps-and-walking-directions.md).

The routing service sits behind `walking_route()` so it can be swapped without
touching the API (architecture rule: external providers behind interfaces).
Development uses the public OSRM "foot" server run by FOSSGIS (OpenStreetMap
data). Production must point DIRECTIONS_OSRM_URL at a service with proper
capacity (decision D19).

Privacy: the two points are sent to the routing service to calculate the route
and are never stored or logged here. Only the outcome (ok / failed) is logged.
"""

import json
import logging
import urllib.error
import urllib.request
from dataclasses import dataclass, field

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from rest_framework.exceptions import APIException

logger = logging.getLogger(__name__)

TIMEOUT_S = 8


class DirectionsUnavailable(APIException):
    status_code = 503
    default_detail = "Walking directions aren't available right now. Try again in a moment."
    default_code = "directions_unavailable"


@dataclass
class Step:
    instruction: str
    distance_m: int
    location: tuple[float, float]  # (lat, lng) where this step starts


@dataclass
class WalkingRoute:
    distance_m: int
    duration_s: int
    path: list[tuple[float, float]]  # (lat, lng) points along the route
    steps: list[Step] = field(default_factory=list)


_COMPASS = [
    "north",
    "north-east",
    "east",
    "south-east",
    "south",
    "south-west",
    "west",
    "north-west",
]


def _compass(bearing):
    return _COMPASS[round((bearing % 360) / 45) % 8]


def _onto(name):
    return f" onto {name}" if name else ""


def instruction_for(step):
    """Plain-English wording for one OSRM step (simple words, no jargon)."""
    maneuver = step.get("maneuver", {})
    kind = maneuver.get("type", "")
    # left, right, slight left, sharp right, straight, uturn (or nothing)
    modifier = maneuver.get("modifier") or ""
    onto = _onto(step.get("name") or "")

    if kind == "depart":
        return f"Head {_compass(maneuver.get('bearing_after', 0))}{onto}"
    if kind == "arrive":
        return "You have arrived"
    if kind in {"roundabout", "rotary"}:
        exit_no = maneuver.get("exit")
        return (
            f"At the roundabout, take exit {exit_no}{onto}"
            if exit_no
            else f"Go around the roundabout{onto}"
        )
    if modifier in {"", "straight"}:
        return f"Continue straight{onto}"
    if modifier == "uturn":
        return "Turn around"
    if modifier.startswith("slight"):
        return f"Keep {modifier.split()[-1]}{onto}"
    return f"Turn {modifier}{onto}"  # left, right, sharp left, sharp right


def walking_route(start, end):
    """Walking route between two (lat, lng) points, or raise DirectionsUnavailable."""
    # OSRM wants "lng,lat;lng,lat".
    coords = f"{start[1]:.6f},{start[0]:.6f};{end[1]:.6f},{end[0]:.6f}"
    base = settings.DIRECTIONS_OSRM_URL.rstrip("/")
    # Only ever call an https:// service from settings: never file:// or anything else.
    if not base.startswith("https://"):
        raise ImproperlyConfigured("DIRECTIONS_OSRM_URL must start with https://")
    url = f"{base}/route/v1/foot/{coords}?overview=full&geometries=geojson&steps=true"
    headers = {"User-Agent": settings.DIRECTIONS_USER_AGENT}
    request = urllib.request.Request(url, headers=headers)  # noqa: S310 (https checked above)
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_S) as response:  # noqa: S310
            data = json.load(response)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        logger.warning("Walking directions request failed: %s", type(exc).__name__)
        raise DirectionsUnavailable() from exc

    if data.get("code") != "Ok" or not data.get("routes"):
        logger.warning("Walking directions: no route (%s)", data.get("code"))
        raise DirectionsUnavailable("We couldn't find a walking route between these places.")

    route = data["routes"][0]
    steps = [
        Step(
            instruction=instruction_for(step),
            distance_m=round(step.get("distance", 0)),
            location=(step["maneuver"]["location"][1], step["maneuver"]["location"][0]),
        )
        for leg in route.get("legs", [])
        for step in leg.get("steps", [])
    ]
    return WalkingRoute(
        distance_m=round(route["distance"]),
        duration_s=round(route["duration"]),
        path=[(lat, lng) for lng, lat in route["geometry"]["coordinates"]],
        steps=steps,
    )
