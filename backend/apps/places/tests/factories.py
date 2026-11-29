from django.utils import timezone

from apps.core.models import DataSource
from apps.core.verification import VerificationStatus
from apps.geo.models import Area, AreaAlias
from apps.places.models import PlaceAlias, TransportCategory, TransportPlace
from apps.places.selectors import make_point

# A fixed reference point (Johannesburg CBD) and offsets of roughly known distance.
CBD = (-26.2041, 28.0473)
ONE_KM_NORTH = (-26.1951, 28.0473)  # ~1.0 km
FOUR_KM_NORTH = (-26.1681, 28.0473)  # ~4.0 km
TWENTY_KM_NORTH = (-26.0241, 28.0473)  # ~20 km


def source(kind=DataSource.Kind.FIELD_SURVEY):
    return DataSource.objects.create(name=f"Test source {kind}", kind=kind)


def area(name="Johannesburg CBD", at=CBD, aliases=(), src=None):
    a = Area.objects.create(
        name=name, kind=Area.Kind.CBD, centroid=make_point(*at), source=src or source()
    )
    for alias in aliases:
        AreaAlias.objects.create(area=a, alias=alias)
    return a


def place(name="Rank", at=CBD, category="taxi_rank", aliases=(), **overrides):
    fields = {
        "name": name,
        "category": TransportCategory.objects.get(code=category),
        "location": make_point(*at),
        "source": overrides.pop("source", None) or source(),
        "verification_status": VerificationStatus.VERIFIED,
        "last_verified_at": timezone.now(),
        "is_published": True,
    }
    fields.update(overrides)
    p = TransportPlace.objects.create(**fields)
    for alias in aliases:
        PlaceAlias.objects.create(place=p, alias=alias)
    return p


def route_origin_places():
    """The ranks that apps/taxi_routes/data/routes.json starts from, so import_routes can run."""
    return {
        "bree": place(
            "Bree Street Taxi Rank", external_ref="osm:node/7886257586", address_text="Bree Street"
        ),
        "noord": place("Noord Taxi Rank", external_ref="osm:way/235100008", at=ONE_KM_NORTH),
        # A different rank from Noord; not mapped yet, like the real data file.
        "mtn": place(
            "MTN Taxi Rank",
            external_ref="rankup:placeholder:mtn-taxi-rank",
            address_text="Johannesburg CBD",
            location=None,
        ),
        "wanderers": place(
            "Wanderers Taxi Rank", external_ref="osm:way/1566814304", at=FOUR_KM_NORTH
        ),
        "terminal": place(
            "Wanderers Bus Terminal",
            external_ref="rankup:placeholder:wanderers-bus-terminal",
            category="long_distance_bus_terminal",
            location=None,
        ),
    }
