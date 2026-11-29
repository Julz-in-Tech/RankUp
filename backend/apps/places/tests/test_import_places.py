import json

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone

from apps.core.models import DataSource
from apps.core.verification import VerificationStatus
from apps.places.management.commands.import_places import DEFAULT_FILE
from apps.places.models import TransportPlace

pytestmark = pytest.mark.django_db


def write_data(tmp_path, places):
    data = {
        "sources": {
            "openstreetmap": {
                "name": "OpenStreetMap",
                "url": "https://www.openstreetmap.org/copyright",
                "licence": "ODbL 1.0",
                "attribution_text": "© OpenStreetMap contributors",
            },
            "placeholder": {
                "name": "Placeholders",
                "url": "",
                "licence": "",
                "attribution_text": "",
            },
        },
        "places": places,
    }
    path = tmp_path / "places.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


def osm_place(**overrides):
    return {
        "external_ref": "osm:node/1",
        "name": "Real Rank",
        "category": "taxi_rank",
        "lat": -26.2,
        "lng": 28.04,
        "description": "",
        "address_text": "Some Street",
        "aliases": ["The Rank"],
        "source": "openstreetmap",
        **overrides,
    }


def placeholder(**overrides):
    return osm_place(
        external_ref="rankup:placeholder:x",
        name="Unmapped Rank",
        lat=None,
        lng=None,
        source="placeholder",
        **overrides,
    )


def test_imports_osm_places_and_placeholders_with_the_right_labels(tmp_path):
    call_command("import_places", file=write_data(tmp_path, [osm_place(), placeholder()]))

    real = TransportPlace.objects.get(external_ref="osm:node/1")
    assert real.verification_status == VerificationStatus.SOURCE_IMPORTED
    assert real.source.kind == DataSource.Kind.OPENSTREETMAP
    assert real.source.attribution_text == "© OpenStreetMap contributors"
    assert (real.location.y, real.location.x) == (-26.2, 28.04)
    assert [a.alias for a in real.aliases.all()] == ["The Rank"]
    assert real.is_published and not real.is_dev_fixture

    unmapped = TransportPlace.objects.get(external_ref="rankup:placeholder:x")
    assert unmapped.location is None
    assert unmapped.verification_status == VerificationStatus.UNVERIFIED


def test_running_again_updates_instead_of_duplicating(tmp_path):
    call_command("import_places", file=write_data(tmp_path, [osm_place()]))
    call_command(
        "import_places", file=write_data(tmp_path, [osm_place(name="Renamed", aliases=["New"])])
    )
    place = TransportPlace.objects.get()
    assert place.name == "Renamed"
    assert [a.alias for a in place.aliases.all()] == ["New"]
    assert DataSource.objects.filter(kind=DataSource.Kind.OPENSTREETMAP).count() == 1


def test_never_undoes_staff_verification_or_deletion(tmp_path):
    path = write_data(tmp_path, [osm_place(), osm_place(external_ref="osm:node/2", name="Other")])
    call_command("import_places", file=path)
    TransportPlace.objects.filter(external_ref="osm:node/1").update(
        verification_status=VerificationStatus.VERIFIED, name="Checked name"
    )
    TransportPlace.objects.filter(external_ref="osm:node/2").update(deleted_at=timezone.now())

    call_command("import_places", file=path)

    verified = TransportPlace.objects.get(external_ref="osm:node/1")
    assert verified.verification_status == VerificationStatus.VERIFIED
    assert verified.name == "Checked name"
    assert TransportPlace.objects.get(external_ref="osm:node/2").deleted_at is not None


def test_rejects_unknown_category(tmp_path):
    with pytest.raises(CommandError, match="Unknown category"):
        call_command("import_places", file=write_data(tmp_path, [osm_place(category="rocket")]))
    assert not TransportPlace.objects.exists()


def test_bundled_johannesburg_file_loads():
    call_command("import_places", file=DEFAULT_FILE)
    names = set(TransportPlace.objects.values_list("name", flat=True))
    assert {"Noord Taxi Rank", "Bree Street Taxi Rank", "Rosebank Gautrain Station"} <= names
    assert TransportPlace.objects.filter(category__code="bus_station").count() == 35
    # Honeydew, Cosmo City, Enkomeni and MTN ranks, and the Wanderers Bus Terminal.
    assert TransportPlace.objects.filter(location__isnull=True).count() == 5


def test_mtn_and_noord_are_different_ranks():
    """MTN Taxi Rank is not Noord Taxi Rank (owner, 2026-11-29), despite OSM's alt_name."""
    call_command("import_places", file=DEFAULT_FILE)
    noord = TransportPlace.objects.get(external_ref="osm:way/235100008")
    mtn = TransportPlace.objects.get(external_ref="rankup:placeholder:mtn-taxi-rank")
    assert mtn.name == "MTN Taxi Rank" and mtn.location is None
    assert not any("mtn" in a.lower() for a in noord.aliases.values_list("alias", flat=True))
