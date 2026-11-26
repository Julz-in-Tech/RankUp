from rest_framework import serializers

from apps.core.serializers import DataSourceSummarySerializer
from apps.fares.models import Fare, FareTable


class FareSerializer(serializers.ModelSerializer):
    peak = serializers.DecimalField(max_digits=7, decimal_places=2, coerce_to_string=False)
    off_peak = serializers.DecimalField(max_digits=7, decimal_places=2, coerce_to_string=False)

    class Meta:
        model = Fare
        fields = ["from_label", "to_label", "peak", "off_peak"]


class FareTableSerializer(serializers.ModelSerializer):
    source = DataSourceSummarySerializer()
    stations = serializers.ListField(child=serializers.CharField())
    fares = FareSerializer(many=True)

    class Meta:
        model = FareTable
        fields = [
            "id",
            "operator",
            "product",
            "effective_from",
            "rules",
            "source",
            "stations",
            "fares",
        ]
