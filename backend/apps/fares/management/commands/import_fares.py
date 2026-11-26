"""Load official fare tables from checked-in data files (docs/features/19-fares.md).

    python manage.py import_fares

Each file in apps/fares/data/ is one operator's table, copied from the operator's
own published fares sheet. Running it again replaces that table's fares.
"""

import json
from datetime import date
from decimal import Decimal
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.core.models import DataSource
from apps.fares.models import Fare, FareTable

DATA_DIR = Path(__file__).resolve().parents[2] / "data"


def _station_order(fares):
    """Stations in the order they first appear in the operator's table (along the line)."""
    seen = []
    for fare in fares:
        for name in (fare["from"], fare["to"]):
            if name not in seen:
                seen.append(name)
    return seen


class Command(BaseCommand):
    help = "Create or update official fare tables from apps/fares/data/*.json."

    @transaction.atomic
    def handle(self, *args, **options):
        files = sorted(DATA_DIR.glob("*.json"))
        if not files:
            raise CommandError(f"No fare files in {DATA_DIR}.")
        for path in files:
            data = json.loads(path.read_text(encoding="utf-8"))
            if data["source"]["kind"] not in {"official", "operator"}:
                raise CommandError(
                    f"{path.name}: fares must come from the operator or an authority."
                )
            source, _ = DataSource.objects.update_or_create(
                name=data["source"]["name"],
                defaults={"kind": data["source"]["kind"], "url": data["source"].get("url", "")},
            )
            table, _ = FareTable.objects.update_or_create(
                operator=data["operator"],
                product=data["product"],
                effective_from=date.fromisoformat(data["effective_from"]),
                defaults={
                    "source": source,
                    "rules": data.get("rules", []),
                    "stations": _station_order(data["fares"]),
                    "is_published": True,
                },
            )
            table.fares.all().delete()
            Fare.objects.bulk_create(
                Fare(
                    table=table,
                    from_label=f["from"],
                    to_label=f["to"],
                    peak=Decimal(str(f["peak_rand"])),
                    off_peak=Decimal(str(f["off_peak_rand"])),
                )
                for f in data["fares"]
            )
            count = len(data["fares"])
            self.stdout.write(self.style.SUCCESS(f"{data['operator']}: {count} fares imported."))
