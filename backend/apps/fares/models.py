"""Official published fares (docs/features/19-fares.md).

Only fares an operator publishes itself are stored (roadmap: "official published
fares; taxi fares only with a recorded source"). Every table keeps its source and
the date it took effect, so passengers can see how current it is.
"""

from django.db import models

from apps.core.models import TimeStampedModel, UUIDModel


class FareTable(UUIDModel, TimeStampedModel):
    operator = models.CharField(max_length=80)  # e.g. "Gautrain"
    product = models.CharField(max_length=120)  # e.g. "Pay-As-You-Go single train trip"
    effective_from = models.DateField()
    source = models.ForeignKey("core.DataSource", on_delete=models.PROTECT, related_name="+")
    # Plain-language rules printed with the fares (peak times, minimum card balance...).
    rules = models.JSONField(default=list, blank=True)
    # Station names in the order the operator lists them (along the line).
    stations = models.JSONField(default=list, blank=True)
    is_published = models.BooleanField(default=True)

    class Meta:
        db_table = "fare_tables"
        ordering = ["operator", "-effective_from"]
        constraints = [
            models.UniqueConstraint(
                fields=["operator", "product", "effective_from"],
                name="one_table_per_operator_product_date",
            )
        ]

    def __str__(self):
        return f"{self.operator} - {self.product} (from {self.effective_from})"


class Fare(UUIDModel):
    """One station pair. The price is the same in both directions."""

    table = models.ForeignKey(FareTable, on_delete=models.CASCADE, related_name="fares")
    from_label = models.CharField(max_length=80)
    to_label = models.CharField(max_length=80)
    peak = models.DecimalField(max_digits=7, decimal_places=2)
    off_peak = models.DecimalField(max_digits=7, decimal_places=2)

    class Meta:
        db_table = "fares"
        ordering = ["from_label", "to_label"]
        constraints = [
            models.UniqueConstraint(
                fields=["table", "from_label", "to_label"], name="one_fare_per_pair"
            )
        ]
