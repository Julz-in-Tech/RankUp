"""Load taxi routes from a checked-in data file (docs/features/04-…, decision D20).

    python manage.py import_routes                    # default file
    python manage.py import_routes --file path.json

Routes from the owner are "community_reported": shown with the label "Reported by
the community – not confirmed" until someone checks them at the rank. Running it
again updates routes by external_ref, but never touches a route that staff have
reviewed (its status changed) or deleted.
"""

import json
from datetime import date
from decimal import Decimal
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.core.models import DataSource
from apps.core.verification import VerificationStatus
from apps.places.models import TransportPlace
from apps.taxi_routes.models import TaxiFare, TaxiRoute

DEFAULT_FILE = Path(__file__).resolve().parents[2] / "data" / "routes.json"
IMPORT_STATUS = VerificationStatus.COMMUNITY_REPORTED


class Command(BaseCommand):
    help = "Create or update taxi routes from a data file."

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
            sources[key], _ = DataSource.objects.update_or_create(
                name=info["name"],
                kind=DataSource.Kind.COMMUNITY,
                defaults={"notes": info.get("notes", "")},
            )

        created = updated = skipped = fares = 0
        for item in data["routes"]:
            origin = TransportPlace.objects.filter(external_ref=item["origin_place_ref"]).first()
            if origin is None:
                ref = item["origin_place_ref"]
                raise CommandError(f"No place with external_ref {ref}: run import_places first.")
            existing = TaxiRoute.objects.filter(external_ref=item["external_ref"]).first()
            if existing and (existing.deleted_at or existing.verification_status != IMPORT_STATUS):
                skipped += 1
                continue
            route, was_created = TaxiRoute.objects.update_or_create(
                external_ref=item["external_ref"],
                defaults={
                    "origin_place": origin,
                    "destination_label": item["destination_label"],
                    "direction_notes": item.get("direction_notes", ""),
                    "passenger_instructions": item.get("passenger_instructions", ""),
                    "source": sources[item["source"]],
                    "verification_status": IMPORT_STATUS,
                    "is_published": True,
                    "is_dev_fixture": False,
                },
            )
            created += was_created
            updated += not was_created
            if "fare_rand" in item:
                # The owner's fare: shown at once, labelled "not confirmed" (D20, D25).
                TaxiFare.objects.update_or_create(
                    external_ref=f"{item['external_ref']}:fare:{item['fare_reported_on']}",
                    defaults={
                        "origin_place": origin,
                        "destination_label": item["destination_label"],
                        "route": route,
                        "amount": Decimal(str(item["fare_rand"])),
                        "reported_on": date.fromisoformat(item["fare_reported_on"]),
                        "source": sources[item["source"]],
                        "review_status": TaxiFare.Review.APPROVED,
                    },
                )
                fares += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Routes imported: {created} new, {updated} updated, "
                f"{skipped} left alone (reviewed or deleted by staff); {fares} fares."
            )
        )
