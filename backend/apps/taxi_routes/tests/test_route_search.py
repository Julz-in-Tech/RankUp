import pytest

from apps.core.verification import VerificationStatus
from apps.places.tests import factories as f
from apps.taxi_routes.models import TaxiRoute

pytestmark = pytest.mark.django_db

SEARCH = "/api/v1/routes/search"


def route(origin, destination="Rosebank", status=VerificationStatus.COMMUNITY_REPORTED, **extra):
    return TaxiRoute.objects.create(
        origin_place=origin,
        destination_label=destination,
        source=f.source(),
        verification_status=status,
        is_published=True,
        **extra,
    )


def test_finds_route_by_destination_and_adds_the_confirm_note(api_client):
    route(f.place("Bree"))
    body = api_client.get(SEARCH, {"to_q": "rose"}).json()
    assert [r["origin"]["name"] for r in body] == ["Bree"]
    assert "confirm the destination with the driver" in body[0]["note"]
    assert body[0]["verification"]["status_label"].startswith("Reported by the community")


def test_with_a_start_point_only_nearby_ranks_closest_first(api_client):
    route(f.place("Far", at=f.TWENTY_KM_NORTH))
    route(f.place("Four km", at=f.FOUR_KM_NORTH))
    route(f.place("One km", at=f.ONE_KM_NORTH))
    body = api_client.get(
        SEARCH, {"to_q": "Rosebank", "from_lat": f.CBD[0], "from_lng": f.CBD[1], "radius_m": 5000}
    ).json()
    assert [r["origin"]["name"] for r in body] == ["One km", "Four km"]
    assert 900 < body[0]["distance_m"] < 1100


def test_verified_routes_are_listed_before_community_reports(api_client):
    route(f.place("Community", at=f.CBD))
    route(
        f.place("Verified", at=f.ONE_KM_NORTH), status=VerificationStatus.VERIFIED
    )  # further away
    body = api_client.get(
        SEARCH, {"to_q": "Rosebank", "from_lat": f.CBD[0], "from_lng": f.CBD[1]}
    ).json()
    assert [r["origin"]["name"] for r in body] == ["Verified", "Community"]


def test_unpublished_and_deleted_routes_are_hidden(api_client):
    from django.utils import timezone

    hidden = route(f.place("Hidden"))
    hidden.is_published = False
    hidden.save()
    route(f.place("Deleted"), deleted_at=timezone.now())
    assert api_client.get(SEARCH, {"to_q": "Rosebank"}).json() == []


def test_no_match_is_an_empty_list_not_an_error(api_client):
    route(f.place("Bree"))
    response = api_client.get(SEARCH, {"to_q": "Durban"})
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.parametrize(
    "params",
    [
        {},
        {"to_q": "x"},
        {"to_q": "Rosebank", "from_lat": -26.2},
        {"to_q": "Rosebank", "from_lat": 51, "from_lng": 0},
    ],
)
def test_bad_queries_are_rejected(api_client, params):
    assert api_client.get(SEARCH, params).status_code == 400


def test_route_detail_and_routes_from_a_place(api_client):
    bree = f.place("Bree")
    r = route(bree)
    assert api_client.get(f"/api/v1/routes/{r.id}").json()["destination_label"] == "Rosebank"
    from_place = api_client.get(f"/api/v1/places/{bree.id}/routes").json()
    assert [x["id"] for x in from_place] == [str(r.id)]
