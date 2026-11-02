from django.core.management.base import BaseCommand, CommandError

from apps.core.selectors import dev_fixture_counts


class Command(BaseCommand):
    help = "Fail if any development fixture data exists. The production container runs this first."

    def handle(self, *args, **options):
        counts = dev_fixture_counts()
        if counts:
            found = ", ".join(f"{label}={count}" for label, count in sorted(counts.items()))
            raise CommandError(f"Development fixture data found ({found}). Refusing to continue.")
        self.stdout.write(self.style.SUCCESS("No development fixture data found."))
