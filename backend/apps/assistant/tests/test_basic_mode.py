"""The no-AI mode: answers from RankUp's database by pattern matching (basic.py)."""

import pytest
from django.core.management import call_command

from apps.core.verification import VerificationStatus
from apps.places.tests import factories as f
from apps.taxi_routes.models import TaxiRoute

pytestmark = pytest.mark.django_db

URL = "/api/v1/assistant/chat"
CONFIRM = "confirm the destination with the driver or a rank marshal"


@pytest.fixture(autouse=True)
def no_ai(settings):
    settings.ASSISTANT_ENABLED = False


@pytest.fixture
def rosebank_routes():
    f.place("Bree Street Taxi Rank", external_ref="osm:node/7886257586", address_text="Bree Street")
    f.place("Noord Taxi Rank", external_ref="osm:way/235100008", at=f.ONE_KM_NORTH)
    call_command("import_routes")


def ask(client, question, **extra):
    response = client.post(
        URL, {"messages": [{"role": "user", "content": question}], **extra}, format="json"
    )
    assert response.status_code == 200
    return response.json()


@pytest.mark.parametrize(
    "question",
    [
        "Where can I catch a taxi to Rosebank?",
        "I need taxis to Rosebank please",
        "how do I get to Rosebank Mall",
        "TAXI TO ROSEBANK",
    ],
)
def test_taxi_to_rosebank_names_both_ranks_and_says_not_confirmed(
    api_client, rosebank_routes, question
):
    body = ask(api_client, question)
    assert "Bree Street Taxi Rank (Bree Street)" in body["reply"]
    assert "Noord Taxi Rank" in body["reply"]
    assert "not confirmed yet" in body["reply"]
    assert CONFIRM in body["reply"]
    assert {p["name"] for p in body["places"]} == {"Bree Street Taxi Rank", "Noord Taxi Rank"}


def test_verified_routes_are_not_called_unconfirmed(api_client, rosebank_routes):
    TaxiRoute.objects.update(verification_status=VerificationStatus.VERIFIED)
    reply = ask(api_client, "taxi to Rosebank")["reply"]
    assert "not confirmed" not in reply
    assert CONFIRM in reply


def test_unknown_destination_is_honest_not_a_guess(api_client, rosebank_routes):
    body = ask(api_client, "Where can I get a taxi to Polokwane?")
    assert "doesn't have a taxi route to Polokwane recorded yet" in body["reply"]
    assert body["places"] == []


def test_near_me_needs_a_starting_point(api_client):
    assert "Use my location" in ask(api_client, "Which taxi ranks are near me?")["reply"]


def test_near_me_lists_the_closest_of_the_right_kind(api_client):
    f.place("Close Rank", at=f.ONE_KM_NORTH)
    f.place("Far Rank", at=f.FOUR_KM_NORTH)
    f.place("Close Bus Stop", at=f.ONE_KM_NORTH, category="bus_stop")
    body = ask(
        api_client, "Which taxi ranks are near me?", origin={"lat": f.CBD[0], "lng": f.CBD[1]}
    )
    reply = body["reply"]
    assert reply.index("Close Rank") < reply.index("Far Rank")
    assert "Close Bus Stop" not in reply
    assert "Close Rank (Taxi rank), 997 m away" in reply
    assert "Far Rank (Taxi rank), 4.0 km away" in reply


def test_where_is_finds_a_place(api_client, rosebank_routes):
    body = ask(api_client, "Where is Bree?")
    assert "Bree Street Taxi Rank" in body["reply"]
    assert body["places"][0]["name"] == "Bree Street Taxi Rank"


def test_a_bare_place_name_is_searched(api_client, rosebank_routes):
    assert "Noord Taxi Rank" in ask(api_client, "noord")["reply"]


@pytest.mark.parametrize(
    ("question", "expected"),
    [
        ("How much is a taxi to town?", "doesn't have checked fares"),
        ("Can I pay with a card?", "only take cash"),
        ("Are there timetables?", "don't follow a timetable"),
        ("How do taxi ranks work?", "marshals"),
        ("How do I stop a taxi with a hand signal?", "doesn't show hand signals yet"),
        ("hello", "I can help with"),
        ("thanks", "Travel safely"),
        ("asdf qwer", "didn't understand"),
    ],
)
def test_common_questions(api_client, question, expected):
    assert expected in ask(api_client, question)["reply"]


def test_danger_always_gets_emergency_guidance_first(api_client, rosebank_routes):
    reply = ask(api_client, "I feel unsafe, which taxi to Rosebank?")["reply"]
    assert "contact the police or emergency services straight away" in reply
    assert "Bree" not in reply


def test_status_endpoint_says_basic(api_client):
    assert api_client.get("/api/v1/assistant/status").json() == {"mode": "basic"}


def test_no_ai_mode_allows_more_questions_per_minute(api_client):
    for _ in range(30):
        assert (
            api_client.post(
                URL, {"messages": [{"role": "user", "content": "hi"}]}, format="json"
            ).status_code
            == 200
        )
    assert (
        api_client.post(
            URL, {"messages": [{"role": "user", "content": "hi"}]}, format="json"
        ).status_code
        == 429
    )
