import io
import json
import urllib.error

import pytest
from django.core.cache import cache

from apps.geo import geocoding
from apps.geo.geocoding import short_address

pytestmark = pytest.mark.django_db

URL = "/api/v1/geocode/reverse"
CBD = {"lat": -26.2041, "lng": 28.0473}

NOMINATIM_OK = {
    "display_name": "12, Plein Street, Johannesburg CBD, Johannesburg, Gauteng, 2001, South Africa",
    "address": {
        "house_number": "12",
        "road": "Plein Street",
        "suburb": "Johannesburg CBD",
        "city": "Johannesburg",
        "state": "Gauteng",
    },
}


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


@pytest.fixture
def nominatim(monkeypatch):
    calls = []

    def fake_urlopen(request, timeout):
        calls.append(request.full_url)
        cache.delete(geocoding._SLOT_KEY)  # tests don't wait out the 1-second slot
        if isinstance(fake_urlopen.result, Exception):
            raise fake_urlopen.result
        return FakeResponse(json.dumps(fake_urlopen.result).encode())

    fake_urlopen.result = NOMINATIM_OK
    fake_urlopen.calls = calls
    monkeypatch.setattr(geocoding.urllib.request, "urlopen", fake_urlopen)
    return fake_urlopen


def test_returns_a_short_street_address(api_client, nominatim):
    response = api_client.get(URL, CBD)
    assert response.status_code == 200
    assert response.json() == {
        "label": "12 Plein Street, Johannesburg CBD, Johannesburg",
        "attribution": "Address: © OpenStreetMap contributors",
    }
    assert "lat=-26.204100&lon=28.047300" in nominatim.calls[0]


def test_service_down_gives_friendly_503(api_client, nominatim):
    nominatim.result = urllib.error.URLError("down")
    response = api_client.get(URL, CBD)
    assert response.status_code == 503
    assert response.json()["type"] == "address_unavailable"


def test_falls_back_to_the_place_name_when_there_is_no_street(api_client, nominatim):
    nominatim.result = {
        "display_name": "Klipriviersberg, Johannesburg, Gauteng, South Africa",
        "address": {},
    }
    assert api_client.get(URL, CBD).json()["label"] == "Klipriviersberg, Johannesburg, Gauteng"


@pytest.mark.parametrize(
    "params", [{"lat": -26.2}, {"lat": 51.5, "lng": -0.1}, {"lat": "x", "lng": 28}]
)
def test_rejects_bad_points_without_calling_the_service(api_client, nominatim, params):
    assert api_client.get(URL, params).status_code == 400
    assert nominatim.calls == []


def test_only_one_request_per_second_across_the_app(api_client, nominatim, monkeypatch):
    monkeypatch.setattr(geocoding.time, "sleep", lambda s: None)
    cache.add(geocoding._SLOT_KEY, 1, timeout=1)  # another user's lookup just happened
    response = api_client.get(URL, CBD)
    assert response.status_code == 503
    assert nominatim.calls == []


def test_is_rate_limited(api_client, nominatim):
    for _ in range(10):
        assert api_client.get(URL, CBD).status_code == 200
    assert api_client.get(URL, CBD).status_code == 429


def test_short_address_skips_missing_and_repeated_parts():
    assert short_address(
        {"road": "Bree Street", "suburb": "Johannesburg", "city": "Johannesburg"}
    ) == ("Bree Street, Johannesburg")
    assert (
        short_address({"pedestrian": "Gandhi Square", "city": "Johannesburg"})
        == "Gandhi Square, Johannesburg"
    )
