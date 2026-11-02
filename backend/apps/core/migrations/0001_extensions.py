from django.contrib.postgres.operations import CreateExtension, TrigramExtension
from django.db import migrations


class Migration(migrations.Migration):
    """PostgreSQL extensions: PostGIS (maps/distances) and pg_trgm (typo-tolerant search)."""

    dependencies = []

    operations = [
        CreateExtension("postgis"),
        TrigramExtension(),
    ]
