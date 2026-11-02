"""Read-only queries for transport places."""

from django.conf import settings
from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.geos import Point
from django.contrib.gis.measure import D
from django.contrib.postgres.search import TrigramSimilarity
from django.db.models import Q

from apps.places.models import PlaceAlias, TransportCategory, TransportPlace


def make_point(lat, lng):
    # Careful: a Point is (x, y) = (longitude, latitude).
    return Point(lng, lat, srid=4326)


def public_places():
    """Only what passengers may see: published, not deleted, no test data in production."""
    qs = TransportPlace.objects.filter(is_published=True, deleted_at__isnull=True).select_related(
        "category", "area", "source"
    )
    if not settings.ALLOW_DEV_FIXTURES:
        qs = qs.exclude(is_dev_fixture=True)
    return qs


def known_category_codes(codes):
    return set(TransportCategory.objects.filter(code__in=codes).values_list("code", flat=True))


def nearby_places(*, lat, lng, radius_m, category_codes=None):
    """Places within radius_m metres, closest first.

    ST_DWithin uses the spatial index, so PostGIS jumps straight to nearby points
    instead of measuring the distance to every place in the country.
    """
    point = make_point(lat, lng)
    qs = public_places().filter(location__dwithin=(point, D(m=radius_m)))
    if category_codes:
        qs = qs.filter(category__code__in=category_codes)
    return qs.annotate(distance=Distance("location", point)).order_by("distance", "name")


def search_places(*, query, lat=None, lng=None, radius_m=None, category_codes=None):
    """Search by place name, alias or area name. Sorted by distance if a point is given."""
    alias_matches = PlaceAlias.objects.filter(
        Q(alias__icontains=query) | Q(alias__trigram_similar=query)
    ).values("place_id")
    qs = public_places().filter(
        Q(name__icontains=query)
        | Q(name__trigram_similar=query)
        | Q(id__in=alias_matches)
        | Q(area__name__icontains=query)
        | Q(area__aliases__alias__icontains=query)
    )
    if category_codes:
        qs = qs.filter(category__code__in=category_codes)
    qs = qs.distinct()

    if lat is not None and lng is not None:
        point = make_point(lat, lng)
        if radius_m:
            qs = qs.filter(location__dwithin=(point, D(m=radius_m)))
        return qs.annotate(distance=Distance("location", point)).order_by("distance", "name")
    return qs.annotate(similarity=TrigramSimilarity("name", query)).order_by("-similarity", "name")
