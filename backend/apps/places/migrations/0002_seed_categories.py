from django.db import migrations

# Reference data (the list of transport TYPES), not transport places.
CATEGORIES = [
    ("taxi_rank", "Taxi rank"),
    ("taxi_stop", "Taxi stop"),
    ("metered_taxi", "Metered taxi"),
    ("ehailing_pickup_point", "E-hailing pickup point"),
    ("bus_station", "Bus station"),
    ("bus_stop", "Bus stop"),
    ("gautrain_station", "Gautrain station"),
    ("gautrain_bus_stop", "Gautrain bus stop"),
    ("rail_station", "Train station"),
    ("long_distance_bus_terminal", "Long-distance bus terminal"),
]


def seed(apps, schema_editor):
    TransportCategory = apps.get_model("places", "TransportCategory")
    for order, (code, name) in enumerate(CATEGORIES):
        TransportCategory.objects.update_or_create(
            code=code, defaults={"name": name, "icon_key": code, "sort_order": order}
        )


def unseed(apps, schema_editor):
    apps.get_model("places", "TransportCategory").objects.filter(
        code__in=[code for code, _ in CATEGORIES]
    ).delete()


class Migration(migrations.Migration):
    dependencies = [("places", "0001_initial")]

    operations = [migrations.RunPython(seed, unseed)]
