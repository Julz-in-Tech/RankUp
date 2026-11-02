"""Load CLEARLY LABELLED fake data so the map has something to show in development.

    python manage.py load_dev_fixtures            # (re)load
    python manage.py load_dev_fixtures --remove   # delete all of it

Rules (docs/features/12-data-sources-and-verification.md):
- Every place is named "... (TEST DATA)" and has is_dev_fixture=True.
- Area names are real Gauteng places with approximate centre points so search
  and the map behave realistically. Everything is tied to a "dev_fixture" source,
  so the production container refuses to start while any of it exists.
- Nothing here claims a real rank, route, timetable or phone number.
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.core.models import DataSource
from apps.core.verification import VerificationStatus
from apps.geo.models import Area, AreaAlias
from apps.places.models import PlaceAlias, TransportCategory, TransportPlace
from apps.places.selectors import make_point

SOURCE_NAME = "RankUp development test data"

# name, kind, lat, lng, aliases (approximate area centres)
AREAS = [
    ("Johannesburg CBD", Area.Kind.CBD, -26.2041, 28.0473, ["Joburg CBD", "Town", "Jozi"]),
    ("Braamfontein", Area.Kind.SUBURB, -26.1929, 28.0305, ["Braam"]),
    ("Sandton", Area.Kind.SUBURB, -26.1076, 28.0567, []),
    ("Alexandra", Area.Kind.TOWNSHIP, -26.1036, 28.0975, ["Alex"]),
    ("Soweto", Area.Kind.TOWNSHIP, -26.2485, 27.8540, []),
    ("Cosmo City", Area.Kind.SUBURB, -26.0225, 27.9353, []),
]

V = VerificationStatus
# area, label, category, lat offset, lng offset, verification status, aliases
PLACES = [
    ("Johannesburg CBD", "Test Taxi Rank A", "taxi_rank", 0.0020, 0.0010, V.VERIFIED, ["Rank A"]),
    ("Johannesburg CBD", "Test Taxi Rank B", "taxi_rank", -0.0035, 0.0040, V.SOURCE_IMPORTED, []),
    ("Johannesburg CBD", "Test Bus Station", "bus_station", 0.0010, -0.0045, V.VERIFIED, []),
    (
        "Johannesburg CBD",
        "Test Metered Taxi Stand",
        "metered_taxi",
        -0.0015,
        -0.0020,
        V.COMMUNITY_REPORTED,
        [],
    ),
    ("Johannesburg CBD", "Test Train Station", "rail_station", 0.0045, 0.0005, V.OFFICIAL, []),
    ("Braamfontein", "Test Taxi Stop C", "taxi_stop", 0.0010, 0.0015, V.SOURCE_IMPORTED, []),
    ("Braamfontein", "Test Bus Stop D", "bus_stop", -0.0012, -0.0008, V.VERIFIED, []),
    ("Sandton", "Test Gautrain Station", "gautrain_station", 0.0005, 0.0010, V.OFFICIAL, []),
    (
        "Sandton",
        "Test E-hailing Pickup Point",
        "ehailing_pickup_point",
        -0.0020,
        0.0025,
        V.VERIFIED,
        [],
    ),
    ("Sandton", "Test Taxi Rank E", "taxi_rank", 0.0030, -0.0030, V.UNVERIFIED, []),
    ("Alexandra", "Test Taxi Rank F", "taxi_rank", 0.0008, -0.0012, V.VERIFIED, ["Rank F"]),
    ("Soweto", "Test Taxi Rank G", "taxi_rank", 0.0025, 0.0030, V.VERIFIED, []),
    (
        "Soweto",
        "Test Long-distance Bus Terminal",
        "long_distance_bus_terminal",
        -0.0030,
        0.0010,
        V.SOURCE_IMPORTED,
        [],
    ),
    ("Cosmo City", "Test Taxi Rank H", "taxi_rank", -0.0010, 0.0020, V.COMMUNITY_REPORTED, []),
]


def remove_fixtures():
    sources = DataSource.objects.filter(kind=DataSource.Kind.DEV_FIXTURE)
    TransportPlace._base_manager.filter(is_dev_fixture=True).delete()
    Area.objects.filter(source__in=sources).delete()
    sources.delete()


class Command(BaseCommand):
    help = "Load (or --remove) clearly labelled development test data."

    def add_arguments(self, parser):
        parser.add_argument("--remove", action="store_true", help="Delete all test data.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.ALLOW_DEV_FIXTURES:
            raise CommandError("Test data is not allowed in this environment.")

        remove_fixtures()
        if options["remove"]:
            self.stdout.write(self.style.SUCCESS("All development test data removed."))
            return

        source = DataSource.objects.create(
            name=SOURCE_NAME,
            kind=DataSource.Kind.DEV_FIXTURE,
            notes="Fake data for development only. Never shown in production.",
        )
        areas = {}
        for name, kind, lat, lng, aliases in AREAS:
            area = Area.objects.create(
                name=name,
                kind=kind,
                municipality="City of Johannesburg",
                province="Gauteng",
                centroid=make_point(lat, lng),
                source=source,
            )
            AreaAlias.objects.bulk_create(AreaAlias(area=area, alias=a) for a in aliases)
            areas[name] = (area, lat, lng)

        categories = {c.code: c for c in TransportCategory.objects.all()}
        now = timezone.now()
        trusted = {V.VERIFIED, V.OFFICIAL}
        for area_name, label, code, dlat, dlng, status, aliases in PLACES:
            area, lat, lng = areas[area_name]
            place = TransportPlace.objects.create(
                name=f"{label} (TEST DATA)",
                category=categories[code],
                description="Development test data. This place does not exist.",
                address_text=f"Test address, {area_name}",
                area=area,
                location=make_point(lat + dlat, lng + dlng),
                operating_hours={"summary": "Test hours only"} if status in trusted else None,
                verification_status=status,
                source=source,
                last_verified_at=now if status in trusted else None,
                is_published=True,
                is_dev_fixture=True,
            )
            PlaceAlias.objects.bulk_create(PlaceAlias(place=place, alias=a) for a in aliases)

        self.stdout.write(
            self.style.SUCCESS(f"Loaded {len(AREAS)} test areas and {len(PLACES)} test places.")
        )
