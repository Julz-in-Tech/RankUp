"""Reverse geocoding: coordinates → a short street address (docs/features/11-…).

Shown so people can check that "my location" is really where they are.
The provider sits behind `reverse_geocode()` (architecture rule: external
providers behind interfaces). Development uses OpenStreetMap's public Nominatim
service, which allows at most ONE request per second for the whole app; that
limit is enforced across all workers with a short lock in the cache (Redis).

Privacy: the point is sent to the provider and then forgotten. Results are NOT
cached on the server (a cache keyed by location would be a record of where
people were), and nothing about the point is logged.
"""

import json
import logging
import time
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from rest_framework.exceptions import APIException

logger = logging.getLogger(__name__)

TIMEOUT_S = 5
_SLOT_KEY = "geocoder:request-slot"


class AddressUnavailable(APIException):
    status_code = 503
    default_detail = "We couldn't look up the address right now."
    default_code = "address_unavailable"


def _wait_for_slot():
    """At most one provider request per second across the whole app (Nominatim's rule)."""
    for _ in range(3):
        if cache.add(_SLOT_KEY, 1, timeout=1):
            return
        time.sleep(0.4)
    raise AddressUnavailable()


def short_address(address):
    """'12 Plein Street, Johannesburg CBD, Johannesburg' from Nominatim's address parts."""
    street = " ".join(
        p
        for p in (address.get("house_number"), address.get("road") or address.get("pedestrian"))
        if p
    )
    area = address.get("suburb") or address.get("neighbourhood") or address.get("quarter")
    city = address.get("city") or address.get("town") or address.get("village")
    parts = []
    for part in (street, area, city):
        if part and part not in parts:
            parts.append(part)
    return ", ".join(parts)


def reverse_geocode(lat, lng):
    """A short address for a point, or raise AddressUnavailable."""
    base = settings.GEOCODER_URL.rstrip("/")
    if not base.startswith("https://"):
        raise ImproperlyConfigured("GEOCODER_URL must start with https://")
    query = urllib.parse.urlencode(
        {
            "format": "jsonv2",
            "lat": f"{lat:.6f}",
            "lon": f"{lng:.6f}",
            "zoom": 18,
            "addressdetails": 1,
        }
    )
    headers = {"User-Agent": settings.GEOCODER_USER_AGENT, "Accept-Language": "en"}
    request = urllib.request.Request(f"{base}/reverse?{query}", headers=headers)  # noqa: S310 (https checked above)
    _wait_for_slot()
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_S) as response:  # noqa: S310
            data = json.load(response)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        logger.warning("Reverse geocoding failed: %s", type(exc).__name__)
        raise AddressUnavailable() from exc

    label = short_address(data.get("address") or {})
    if not label:
        # No street or suburb (e.g. open veld): fall back to the first parts of the full name.
        label = ", ".join((data.get("display_name") or "").split(", ")[:3])
    if not label:
        raise AddressUnavailable("We couldn't find an address for this spot.")
    return label
