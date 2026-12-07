"""Load the real Johannesburg transport places from a checked-in data file.

    python manage.py import_places                    # default file
    python manage.py import_places --file path.json   # another file

The default file (apps/places/data/johannesburg_places.json) was built from
OpenStreetMap and checked by hand. Rules (docs/features/12-data-sources-and-verification.md):
- OpenStreetMap places are "source_imported": shown with the label
  "Public map data – not yet verified" until someone verifies them.
- Placeholders (and ranks from the NLTIS register) are real places we haven't mapped yet. They have no location,
  are "unverified", and can only be found by name.
- Running it again updates places by external_ref instead of duplicating them.
  A place that staff have since reviewed (its status changed) or deleted is left
  alone, so an import never undoes their work.
"""

import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.core.models import DataSource
from apps.core.verification import VerificationStatus
from apps.places.models import PlaceAlias, TransportCategory, TransportPlace
from apps.places.selectors import make_point

DEFAULT_FILE = Path(__file__).resolve().parents[2] / "data" / "johannesburg_places.json"

SOURCE_KINDS = {
    "openstreetmap": (DataSource.Kind.OPENSTREETMAP, VerificationStatus.SOURCE_IMPORTED),
    "placeholder": (DataSource.Kind.COMMUNITY, VerificationStatus.UNVERIFIED),
    # Ranks named in the national taxi association routes register (NLTIS). The register
    # gives no location, so they are placeholders too: official name, unverified place.
    "nltis": (DataSource.Kind.OFFICIAL, VerificationStatus.UNVERIFIED),
}


class Command(BaseCommand):
    help = "Create or update real transport places from a data file."

    def add_arguments(self, parser):
        parser.add_argument("--file", type=Path, default=DEFAULT_FILE)

    @transaction.atomic
    def handle(self, *args, **options):
        try:
            data = json.loads(options["file"].read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            raise CommandError(f"Could not read {options['file']}: {exc}") from exc

        sources = {}
        for key, info in data["sources"].items():
            if key not in SOURCE_KINDS:
                raise CommandError(f"Unknown source '{key}'.")
            kind, status = SOURCE_KINDS[key]
            source, _ = DataSource.objects.update_or_create(
                name=info["name"],
                kind=kind,
                defaults={
                    "url": info["url"],
                    "licence": info["licence"],
                    "attribution_text": info["attribution_text"],
                },
            )
            sources[key] = (source, status)

        categories = {c.code: c for c in TransportCategory.objects.all()}
        created = updated = skipped = 0
        for item in data["places"]:
            if item["category"] not in categories:
                raise CommandError(f"Unknown category '{item['category']}' for {item['name']}.")
            source, status = sources[item["source"]]
            existing = TransportPlace.objects.filter(external_ref=item["external_ref"]).first()
            if existing and (existing.deleted_at or existing.verification_status != status):
                skipped += 1
                continue
            has_location = item["lat"] is not None and item["lng"] is not None
            place, was_created = TransportPlace.objects.update_or_create(
                external_ref=item["external_ref"],
                defaults={
                    "name": item["name"],
                    "category": categories[item["category"]],
                    "description": item["description"],
                    "address_text": item["address_text"],
                    "location": make_point(item["lat"], item["lng"]) if has_location else None,
                    "source": source,
                    "verification_status": status,
                    "is_published": True,
                    "is_dev_fixture": False,
                },
            )
            place.aliases.all().delete()
            PlaceAlias.objects.bulk_create(
                PlaceAlias(place=place, alias=a) for a in item["aliases"]
            )
            created += was_created
            updated += not was_created

        self.stdout.write(
            self.style.SUCCESS(
                f"Places imported: {created} new, {updated} updated, "
                f"{skipped} left alone (reviewed or deleted by staff)."
            )
        )
