from django.apps import apps

from apps.core.models import DataSource
from apps.core.verification import VerifiedContent


def dev_fixture_counts():
    """Count development fixture rows per table. Empty dict means none exist."""
    counts = {}
    for model in apps.get_models():
        if issubclass(model, VerifiedContent):
            # _base_manager also sees soft-deleted rows.
            count = model._base_manager.filter(is_dev_fixture=True).count()
            if count:
                counts[model._meta.label] = count
    sources = DataSource.objects.filter(kind=DataSource.Kind.DEV_FIXTURE).count()
    if sources:
        counts[DataSource._meta.label] = sources
    return counts
