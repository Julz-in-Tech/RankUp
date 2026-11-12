"""The e-hailing services passengers can filter by (reference list, not transport data)."""

from django.db import migrations

SERVICES = [("uber", "Uber"), ("bolt", "Bolt"), ("indrive", "inDrive"), ("other", "Other services")]


def seed(apps, schema_editor):
    EhailingService = apps.get_model("pickup_notices", "EhailingService")
    for code, name in SERVICES:
        EhailingService.objects.update_or_create(code=code, defaults={"name": name})


class Migration(migrations.Migration):
    dependencies = [("pickup_notices", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
