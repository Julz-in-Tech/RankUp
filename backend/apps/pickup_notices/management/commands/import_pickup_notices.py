"""Load e-hailing pickup notices from a checked-in, sourced data file (features/06).

    python manage.py import_pickup_notices
    python manage.py import_pickup_notices --file path.json

Notices from news reports are published as "Not yet verified" with their source
and the date of the report, so passengers can judge how current they are.
Running it again updates notices by external_ref but leaves alone any notice
that staff have reviewed (status changed) or deleted.
"""

import json
from datetime import datetime
from pathlib import Path

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.core.models import DataSource
from apps.core.verification import VerificationStatus
from apps.pickup_notices.models import PickupNotice
from apps.pickup_notices.services import save_notice
from apps.places.models import TransportPlace

DEFAULT_FILE = Path(__file__).resolve().parents[2] / "data" / "pickup_notices.json"
IMPORT_STATUS = VerificationStatus.UNVERIFIED


class Command(BaseCommand):
    help = "Create or update e-hailing pickup notices from a sourced data file."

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
                defaults={"kind": info["kind"], "url": info.get("url", "")},
            )

        created = updated = skipped = 0
        for item in data["notices"]:
            place = TransportPlace.objects.filter(external_ref=item["place_ref"]).first()
            if place is None:
                ref = item["place_ref"]
                raise CommandError(f"No place with external_ref {ref}: run import_places first.")
            notice = PickupNotice.objects.filter(external_ref=item["external_ref"]).first()
            if notice and (notice.deleted_at or notice.verification_status != IMPORT_STATUS):
                skipped += 1
                continue
            is_new = notice is None
            notice = notice or PickupNotice(external_ref=item["external_ref"])
            notice.place = place
            notice.location = place.location
            notice.notice_type = item["notice_type"]
            notice.title = item["title"]
            notice.description = item["description"]
            notice.alternative_pickup = item.get("alternative_pickup", "")
            notice.reported_at = datetime.fromisoformat(item["reported_at"])
            notice.source = sources[item["source"]]
            notice.verification_status = IMPORT_STATUS
            notice.is_published = True
            notice.is_dev_fixture = False
            try:
                save_notice(notice)
            except ValidationError as exc:
                raise CommandError(f"{item['external_ref']}: {exc.messages[0]}") from exc
            created += is_new
            updated += not is_new

        self.stdout.write(
            self.style.SUCCESS(
                f"Pickup notices imported: {created} new, {updated} updated, "
                f"{skipped} left alone (reviewed or deleted by staff)."
            )
        )
