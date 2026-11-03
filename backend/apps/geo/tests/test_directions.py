import io
import json
import urllib.error

import pytest

from apps.geo import directions
from apps.geo.directions import instruction_for

pytestmark = pytest.mark.django_db

URL = "/api/v1/directions/walking"
CBD = {"from_lat": -26.2041, "from_lng": 28.0473}
NOORD = {"to_lat": -26.19902, "to_lng": 28.04779}

OSRM_OK = {
    "code": "Ok",
    "routes": [
        {
            "distance": 612.4,
            "duration": 441.0,
            "geometry": {
                "coordinates": [[28.0473, -26.2041], [28.0476, -26.2010], [28.04779, -26.19902]]
            },
            "legs": [
                {
                    "steps": [
                        {
                            "name": "Rissik Street",
                            "distance": 300.2,
                            "maneuver": {
                                "type": "depart",
                                "bearing_after": 2,
                                "location": [28.0473, -26.2041],
                            },
                        },
                        {
                            "name": "Plein Street",
                            "distance": 312.2,
                            "maneuver": {
                                "type": "turn",
                                "modifier": "right",
                                "location": [28.0476, -26.2010],
                            },
                        },
                        {
                            "name": "",
                            "distance": 0,
                            "maneuver": {"type": "arrive", "location": [28.04779, -26.19902]},
                        },
                    ]
                }
            ],
        }
    ],
}


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


@pytest.fixture
def osrm(monkeypatch):
    """Replace the network call; records the URL that would have been requested."""
    calls = []

    def fake_urlopen(request, timeout):
        calls.append(request.full_url)
        result = fake_urlopen.result
        if isinstance(result, Exception):
            raise result
        return FakeResponse(json.dumps(result).encode())

    fake_urlopen.result = OSRM_OK
    monkeypatch.setattr(directions.urllib.request, "urlopen", fake_urlopen)
    fake_urlopen.calls = calls
    return fake_urlopen


def test_returns_route_with_plain_english_steps(api_client, osrm):
    response = api_client.get(URL, {**CBD, **NOORD})
    assert response.status_code == 200
    data = response.json()
    assert data["distance_m"] == 612
    assert data["duration_s"] == 441
    assert data["path"][0] == {"lat": -26.2041, "lng": 28.0473}  # converted from OSRM's lng,lat
    assert [s["instruction"] for s in data["steps"]] == [
        "Head north onto Rissik Street",
        "Turn right onto Plein Street",
        "You have arrived",
    ]
    assert "OpenStreetMap" in data["attribution"]
    # OSRM gets lng,lat order and the foot profile.
    assert "/route/v1/foot/28.047300,-26.204100;28.047790,-26.199020" in osrm.calls[0]


def test_routing_service_down_gives_friendly_503(api_client, osrm):
    osrm.result = urllib.error.URLError("down")
    response = api_client.get(URL, {**CBD, **NOORD})
    assert response.status_code == 503
    assert response.json()["type"] == "directions_unavailable"


def test_no_route_found_gives_503(api_client, osrm):
    osrm.result = {"code": "NoRoute", "routes": []}
    response = api_client.get(URL, {**CBD, **NOORD})
    assert response.status_code == 503
    assert "couldn't find a walking route" in response.json()["detail"]


@pytest.mark.parametrize(
    "params",
    [
        {**CBD},  # destination missing
        {**CBD, "to_lat": 51.5, "to_lng": -0.1},  # outside Southern Africa
        {**CBD, "to_lat": -25.7479, "to_lng": 28.2293},  # Pretoria: ~50 km, too far to walk
        {**CBD, "to_lat": "abc", "to_lng": 28.0},
    ],
)
def test_rejects_bad_or_too_far_points(api_client, osrm, params):
    assert api_client.get(URL, params).status_code == 400
    assert osrm.calls == []  # never contacts the routing service


def test_is_rate_limited(api_client, osrm):
    for _ in range(20):
        assert api_client.get(URL, {**CBD, **NOORD}).status_code == 200
    response = api_client.get(URL, {**CBD, **NOORD})
    assert response.status_code == 429
    assert "Retry-After" in response


def test_refuses_a_non_https_routing_service(api_client, osrm, settings):
    settings.DIRECTIONS_OSRM_URL = "file:///etc/passwd"
    # A misconfiguration is a server error: logged on the server, no details to the user.
    response = api_client.get(URL, {**CBD, **NOORD})
    assert response.status_code == 500
    assert response.json()["type"] == "server_error"
    assert osrm.calls == []


@pytest.mark.parametrize(
    ("maneuver", "name", "expected"),
    [
        ({"type": "turn", "modifier": "left"}, "Bree Street", "Turn left onto Bree Street"),
        ({"type": "turn", "modifier": "slight right"}, "", "Keep right"),
        (
            {"type": "turn", "modifier": "sharp left"},
            "Jeppe Street",
            "Turn sharp left onto Jeppe Street",
        ),
        (
            {"type": "continue", "modifier": "straight"},
            "Plein Street",
            "Continue straight onto Plein Street",
        ),
        (
            {"type": "roundabout", "exit": 2},
            "Main Road",
            "At the roundabout, take exit 2 onto Main Road",
        ),
        ({"type": "turn", "modifier": "uturn"}, "", "Turn around"),
    ],
)
def test_instruction_wording(maneuver, name, expected):
    assert instruction_for({"maneuver": maneuver, "name": name}) == expected
