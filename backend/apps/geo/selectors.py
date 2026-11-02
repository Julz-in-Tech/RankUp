from django.conf import settings
from django.contrib.postgres.search import TrigramSimilarity
from django.db.models import Q

from apps.core.models import DataSource
from apps.geo.models import Area, AreaAlias


def public_areas():
    qs = Area.objects.select_related("source")
    if not settings.ALLOW_DEV_FIXTURES:
        qs = qs.exclude(source__kind=DataSource.Kind.DEV_FIXTURE)
    return qs


def search_areas(query, limit=8):
    """Autocomplete: matches names and aliases, tolerating small typos (trigram similarity)."""
    alias_matches = AreaAlias.objects.filter(
        Q(alias__icontains=query) | Q(alias__trigram_similar=query)
    ).values("area_id")
    return (
        public_areas()
        .filter(Q(name__icontains=query) | Q(name__trigram_similar=query) | Q(id__in=alias_matches))
        .annotate(similarity=TrigramSimilarity("name", query))
        .order_by("-similarity", "name")[:limit]
    )
