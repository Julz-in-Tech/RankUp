import pytest
from django.core.management import call_command

from apps.fares.models import Fare, FareTable

pytestmark = pytest.mark.django_db


def pair(fares, a, b):
    return next(f for f in fares if {f["from_label"], f["to_label"]} == {a, b})


def test_official_gautrain_fares_load_with_source_and_rules(api_client):
    call_command("import_fares")
    call_command("import_fares")  # running it again does not duplicate
    assert FareTable.objects.count() == 1
    assert Fare.objects.count() == 45  # 10 stations: every pair once
    [table] = api_client.get("/api/v1/fares").json()
    assert table["operator"] == "Gautrain" and table["effective_from"] == "2026-09-01"
    assert table["source"]["kind"] == "operator" and table["source"]["url"].startswith("https://")
    assert table["stations"][0] == "Hatfield" and "OR Tambo" in table["stations"]
    park_rosebank = pair(table["fares"], "Park", "Rosebank")
    assert (park_rosebank["peak"], park_rosebank["off_peak"]) == (38.0, 30.0)
    # Off-peak is never more than peak; OR Tambo trips cost the same at all times.
    assert all(f["off_peak"] <= f["peak"] for f in table["fares"])
    airport = [f for f in table["fares"] if "OR Tambo" in (f["from_label"], f["to_label"])]
    assert all(f["peak"] == f["off_peak"] for f in airport)
