"""Taxi fares: owner-reported fares on routes, passenger submissions and review (D25)."""

import json

import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.audit.models import AuditLog
from apps.places.models import TransportPlace
from apps.staff.tests.test_staff_api import staff_client
from apps.taxi_routes.management.commands.import_routes import DEFAULT_FILE as DEFAULT_ROUTES
from apps.taxi_routes.models import TaxiFare, TaxiRoute

pytestmark = pytest.mark.django_db


@pytest.fixture
def owner_data():
    call_command("import_places")
    call_command("import_routes")


def noord():
    return TransportPlace.objects.get(external_ref="osm:way/235100008")


def mtn():
    return TransportPlace.objects.get(external_ref="rankup:placeholder:mtn-taxi-rank")


def test_reimport_moves_the_mtn_routes_and_fares_off_noord(tmp_path):
    """Databases loaded before 2026-11-29 have the MTN routes on Noord: one import fixes them."""
    call_command("import_places")
    data = json.loads(DEFAULT_ROUTES.read_text(encoding="utf-8"))
    for item in data["routes"]:
        if item["origin_place_ref"] == "rankup:placeholder:mtn-taxi-rank":
            item["origin_place_ref"] = "osm:way/235100008"  # the old, wrong data
    old = tmp_path / "routes.json"
    old.write_text(json.dumps(data), encoding="utf-8")
    call_command("import_routes", file=old)
    # The owner's routes only: the NLTIS register has its own routes from Noord.
    owner = TaxiRoute.objects.filter(external_ref__startswith="rankup:owner:")
    assert owner.filter(origin_place=noord()).count() == 7

    call_command("import_routes")
    assert owner.filter(origin_place=noord()).count() == 0
    assert owner.filter(origin_place=mtn()).count() == 7
    assert TaxiFare.objects.filter(origin_place=noord()).count() == 0
    moved = TaxiFare.objects.filter(origin_place=mtn()).values_list("destination_label", flat=True)
    assert set(moved) == {
        "Rosebank",
        "Sandton",
        "Midrand",
        "Pretoria",
        "Centurion",
        "Eastgate",
        "Bryanston",
    }
    assert TaxiFare.objects.count() == 11  # moved, not duplicated


def test_owner_fares_show_on_routes_labelled_not_confirmed(owner_data):
    body = APIClient().get("/api/v1/routes/search", {"to_q": "Sandton"}).json()
    [route] = [r for r in body if r["origin"]["name"] == "MTN Taxi Rank"]
    assert route["fare"]["amount"] == 22.0
    assert route["fare"]["reported_on"] == "2026-11-26"
    assert route["fare"]["status_label"].startswith("Reported by the community")
    assert TaxiFare.objects.filter(review_status="approved").count() == 11
    call_command("import_routes")  # running it again does not duplicate fares
    assert TaxiFare.objects.count() == 11


def test_long_distance_fare_from_the_unmapped_terminal(owner_data):
    fares = APIClient().get("/api/v1/fares/taxi", {"q": "Groblersdal"}).json()
    assert [(f["origin"]["name"], f["amount"]) for f in fares] == [
        ("Wanderers Bus Terminal", 270.0)
    ]


def test_passenger_fare_waits_for_review_then_shows(owner_data):
    phone = APIClient()
    sent = phone.post(
        "/api/v1/fares/taxi",
        {"origin_place_id": str(mtn().id), "destination": "Sandton", "amount": "24.00"},
        format="json",
    )
    assert sent.status_code == 201 and sent.json()["review_status"] == "pending"
    # Not shown to anyone yet: Sandton still shows the owner's R22.
    sandton = APIClient().get("/api/v1/fares/taxi", {"q": "Sandton"}).json()
    assert [f["amount"] for f in sandton] == [22.0]

    _, mod = staff_client()
    [pending] = mod.get("/api/v1/admin/taxi-fares").json()
    assert pending["amount"] == 24.0 and pending["has_route"] is True
    url = f"/api/v1/admin/taxi-fares/{pending['id']}/review"
    assert mod.post(url, {"decision": "approve"}, format="json").status_code == 200
    assert (
        mod.post(url, {"decision": "reject"}, format="json").status_code == 409
    )  # already reviewed
    assert AuditLog.objects.filter(action="taxi_fare.approve").count() == 1

    # Newest approved fare wins (same day as the owner's: newer submission first).
    sandton = APIClient().get("/api/v1/fares/taxi", {"q": "Sandton"}).json()
    assert [f["amount"] for f in sandton] == [24.0]


@pytest.mark.parametrize(
    "body",
    [
        {"destination": "Sandton", "amount": "0"},
        {"destination": "Sandton", "amount": "5000"},
        {"destination": "S", "amount": "20"},
        {"destination": "Sandton", "amount": "20", "review_status": "approved"},  # mass assignment
    ],
)
def test_bad_fares_are_rejected(owner_data, body):
    body = {"origin_place_id": str(noord().id), **body}
    assert APIClient().post("/api/v1/fares/taxi", body, format="json").status_code == 400
    assert not TaxiFare.objects.filter(review_status="pending").exists()


def test_fares_only_for_taxi_ranks(owner_data):
    station = TransportPlace.objects.get(external_ref="osm:node/6983544367")  # Rosebank Gautrain
    body = {"origin_place_id": str(station.id), "destination": "Sandton", "amount": "20"}
    assert APIClient().post("/api/v1/fares/taxi", body, format="json").status_code == 400


def test_five_fares_a_day_per_phone(owner_data):
    phone = APIClient()
    body = {"origin_place_id": str(noord().id), "destination": "Sandton", "amount": "23"}
    codes = [phone.post("/api/v1/fares/taxi", body, format="json").status_code for _ in range(6)]
    assert codes == [201] * 5 + [429]


def test_nltis_register_routes_are_official_source_but_not_yet_verified(owner_data):
    """Registered routes (NLTIS) come from an official register, but registered is not running."""
    register = TaxiRoute.objects.filter(external_ref__startswith="nltis:route:")
    assert register.count() >= 1000
    assert set(register.values_list("verification_status", flat=True)) == {"unverified"}
    assert register.first().source.kind == "official"
    # Routes from ranks the app already has on the map, e.g. Bara (Baragwanath) and Bosman.
    assert register.filter(origin_place__external_ref="osm:way/779476870").exists()
    assert register.filter(origin_place__external_ref="osm:way/235097748").exists()


def test_import_refuses_to_mark_routes_official(tmp_path):
    """Only admins set "official": a data file can't."""
    call_command("import_places")
    data = json.loads(DEFAULT_ROUTES.read_text(encoding="utf-8"))
    data["sources"]["nltis"]["status"] = "official"
    bad = tmp_path / "routes.json"
    bad.write_text(json.dumps(data), encoding="utf-8")
    with pytest.raises(Exception, match="can't import routes as 'official'"):
        call_command("import_routes", file=bad)
