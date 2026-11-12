"""Load emergency numbers from a checked-in, sourced data file (features/07).

    python manage.py import_emergency_contacts

Numbers are matched by phone number, so running it again updates them in place.
"""

import json
from datetime import datetime
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.core.models import DataSource
from apps.safety.models import EmergencyContact

DEFAULT_FILE = Path(__file__).resolve().parents[2] / "data" / "emergency_contacts.json"


class Command(BaseCommand):
    help = "Create or update emergency contacts from a sourced data file."

    def add_arguments(self, parser):
        parser.add_argument("--file", type=Path, default=DEFAULT_FILE)

    @transaction.atomic
    def handle(self, *args, **options):
        try:
            data = json.loads(options["file"].read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            raise CommandError(f"Could not read {options['file']}: {exc}") from exc

        checked_on = datetime.fromisoformat(data["checked_on"])
        sources = {}
        for key, info in data["sources"].items():
            sources[key], _ = DataSource.objects.update_or_create(
                name=info["name"], defaults={"kind": info["kind"], "url": info.get("url", "")}
            )

        count = 0
        for item in data["contacts"]:
            EmergencyContact.objects.update_or_create(
                phone=item["phone"],
                defaults={
                    "name": item["name"],
                    "description": item.get("description", ""),
                    "sort_order": item.get("sort_order", 0),
                    "source": sources[item["source"]],
                    "last_verified_at": checked_on,
                },
            )
            count += 1
        self.stdout.write(self.style.SUCCESS(f"Emergency contacts imported: {count}."))
