import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone

from apps.core.verification import VerificationStatus
from apps.places.models import TransportPlace
from apps.places.tests import factories as f

pytestmark = pytest.mark.django_db

NEARBY = "/api/v1/places/nearby"


def nearby(client, **params):
    params = {"lat": f.CBD[0], "lng": f.CBD[1], **params}
    return client.get(NEARBY, params)


def names(response):
    return [item["name"] for item in response.json()["results"]]


# --- Categories ----------------------------------------------------------------------


def test_categories_are_seeded_in_order(api_client):
    response = api_client.get("/api/v1/categories")
    assert response.status_code == 200
    codes = [c["code"] for c in response.json()]
    assert codes[0] == "taxi_rank"
    assert len(codes) == 10
    assert {"gautrain_station", "metered_taxi", "bus_stop"} <= set(codes)


# --- Nearby search ---------------------------------------------------------------------


def test_nearby_returns_places_within_radius_closest_first(api_client):
    f.place("Far", at=f.FOUR_KM_NORTH)
    f.place("Near", at=f.ONE_KM_NORTH)
    f.place("Too far", at=f.TWENTY_KM_NORTH)

    response = nearby(api_client, radius_m=5000)

    assert response.status_code == 200
    assert names(response) == ["Near", "Far"]
    first = response.json()["results"][0]
    assert 950 <= first["distance_m"] <= 1050
    assert first["location"] == {"lat": f.ONE_KM_NORTH[0], "lng": f.ONE_KM_NORTH[1]}
    assert first["category"]["code"] == "taxi_rank"
    assert first["verification"]["status"] == "verified"
    assert first["verification"]["status_label"] == "Verified by RankUp"


def test_nearby_default_radius_is_5km(api_client):
    f.place("Near", at=f.ONE_KM_NORTH)
    f.place("Too far", at=f.TWENTY_KM_NORTH)
    assert names(nearby(api_client)) == ["Near"]


def test_nearby_filters_by_category(api_client):
    f.place("A rank", category="taxi_rank")
    f.place("A bus stop", category="bus_stop")
    response = nearby(api_client, categories="bus_stop")
    assert names(response) == ["A bus stop"]


def test_nearby_hides_unpublished_and_deleted(api_client):
    f.place("Visible")
    f.place("Draft", is_published=False)
    f.place("Deleted", deleted_at=timezone.now())
    assert names(nearby(api_client)) == ["Visible"]


def test_nearby_hides_test_data_when_fixtures_not_allowed(api_client, settings):
    settings.ALLOW_DEV_FIXTURES = False
    f.place("Real")
    f.place("Fake (TEST DATA)", is_dev_fixture=True)
    assert names(nearby(api_client)) == ["Real"]


def test_nearby_is_paginated_with_server_cap(api_client):
    for i in range(3):
        f.place(f"Rank {i}")
    data = nearby(api_client, page_size=2).json()
    assert data["count"] == 3
    assert data["page_size"] == 2
    assert len(data["results"]) == 2


@pytest.mark.parametrize(
    ("params", "field"),
    [
        ({"radius_m": 50_001}, "radius_m"),
        ({"radius_m": -5}, "radius_m"),
        ({"lat": 51.5}, "lat"),  # London: outside Southern Africa
        ({"lng": "abc"}, "lng"),
        ({"categories": "taxi_rank' OR 1=1--"}, "categories"),
        ({"categories": "spaceship"}, "categories"),
    ],
)
def test_nearby_rejects_bad_input(api_client, params, field):
    response = nearby(api_client, **params)
    assert response.status_code == 400
    body = response.json()
    assert body["type"] == "validation_error"
    assert field in body["errors"]


def test_nearby_requires_coordinates(api_client):
    response = api_client.get(NEARBY)
    assert response.status_code == 400
    assert {"lat", "lng"} <= set(response.json()["errors"])


def test_nearby_is_rate_limited(api_client):
    for _ in range(60):
        assert nearby(api_client).status_code == 200
    response = nearby(api_client)
    assert response.status_code == 429
    assert "Retry-After" in response


# --- Text search -------------------------------------------------------------------------


def test_search_by_name_alias_and_area(api_client):
    soweto = f.area("Soweto", aliases=["Kasi"])
    f.place("Baragwanath Rank", aliases=["Bara"])
    f.place("Orlando Stop", area=soweto)

    def search(q):
        return names(api_client.get("/api/v1/places/search", {"q": q}))

    assert search("Baragwanath") == ["Baragwanath Rank"]
    assert search("Bara") == ["Baragwanath Rank"]
    assert search("Soweto") == ["Orlando Stop"]
    assert search("Kasi") == ["Orlando Stop"]


def test_search_with_location_sorts_by_distance(api_client):
    f.place("Station far", at=f.FOUR_KM_NORTH)
    f.place("Station near", at=f.ONE_KM_NORTH)
    response = api_client.get(
        "/api/v1/places/search", {"q": "Station", "lat": f.CBD[0], "lng": f.CBD[1]}
    )
    assert names(response) == ["Station near", "Station far"]
    assert response.json()["results"][0]["distance_m"] is not None


@pytest.mark.parametrize(
    "params",
    [{"q": "a"}, {"q": "x" * 101}, {"q": "rank", "lat": -26.2}, {"q": "rank", "radius_m": 1000}],
)
def test_search_rejects_bad_input(api_client, params):
    assert api_client.get("/api/v1/places/search", params).status_code == 400


def test_unmapped_place_is_found_by_name_but_never_nearby(api_client):
    f.place("Rank near", at=f.ONE_KM_NORTH)
    f.place("Rank unmapped", location=None)

    assert names(nearby(api_client, radius_m=50_000)) == ["Rank near"]

    by_name = api_client.get("/api/v1/places/search", {"q": "Rank"}).json()["results"]
    unmapped = next(p for p in by_name if p["name"] == "Rank unmapped")
    assert unmapped["location"] is None

    # With a point, mapped places come first (sorted by distance), unmapped ones last.
    with_point = api_client.get(
        "/api/v1/places/search", {"q": "Rank", "lat": f.CBD[0], "lng": f.CBD[1]}
    ).json()["results"]
    assert [p["name"] for p in with_point] == ["Rank near", "Rank unmapped"]
    assert with_point[1]["distance_m"] is None


# --- Place detail ------------------------------------------------------------------------


def test_detail_shows_contact_details_only_when_verified(api_client):
    trusted = f.place(
        "Checked", contact_phone="000 000 0000", operating_hours={"summary": "05:00–20:00"}
    )
    unchecked = f.place(
        "Unchecked",
        contact_phone="000 000 0000",
        operating_hours={"summary": "05:00–20:00"},
        verification_status=VerificationStatus.COMMUNITY_REPORTED,
    )
    trusted_data = api_client.get(f"/api/v1/places/{trusted.id}").json()
    unchecked_data = api_client.get(f"/api/v1/places/{unchecked.id}").json()
    assert trusted_data["contact_phone"] == "000 000 0000"
    assert trusted_data["operating_hours"] == {"summary": "05:00–20:00"}
    assert unchecked_data["contact_phone"] == ""
    assert unchecked_data["operating_hours"] is None


def test_detail_of_unmapped_place_has_null_location(api_client):
    unmapped = f.place("Unmapped", location=None)
    response = api_client.get(f"/api/v1/places/{unmapped.id}")
    assert response.status_code == 200
    assert response.json()["location"] is None


def test_detail_of_unpublished_place_is_404(api_client):
    draft = f.place("Draft", is_published=False)
    response = api_client.get(f"/api/v1/places/{draft.id}")
    assert response.status_code == 404
    assert response.json()["type"] == "not_found"


def test_detail_with_invalid_id_is_404(api_client):
    assert api_client.get("/api/v1/places/not-a-uuid").status_code == 404


# --- Areas autocomplete --------------------------------------------------------------------


def test_area_search_matches_aliases_and_typos(api_client):
    f.area("Johannesburg CBD", aliases=["Jozi"])
    f.area("Braamfontein")

    def search(q):
        return [a["name"] for a in api_client.get("/api/v1/areas/search", {"q": q}).json()]

    assert search("Jozi") == ["Johannesburg CBD"]
    assert search("Braamfontien") == ["Braamfontein"]  # typo
    assert search("braam") == ["Braamfontein"]


def test_area_search_validates_query(api_client):
    assert api_client.get("/api/v1/areas/search", {"q": "j"}).status_code == 400


# --- Development test data -------------------------------------------------------------------


def test_load_dev_fixtures_creates_labelled_data_and_blocks_production(api_client):
    call_command("load_dev_fixtures")

    places = TransportPlace.objects.all()
    assert places.count() > 0
    assert all(p.is_dev_fixture and p.name.endswith("(TEST DATA)") for p in places)
    with pytest.raises(CommandError):
        call_command("assert_no_dev_fixtures")

    call_command("load_dev_fixtures", "--remove")
    assert TransportPlace._base_manager.count() == 0
    call_command("assert_no_dev_fixtures")


def test_load_dev_fixtures_refused_where_not_allowed(settings):
    settings.ALLOW_DEV_FIXTURES = False
    with pytest.raises(CommandError, match="not allowed"):
        call_command("load_dev_fixtures")
