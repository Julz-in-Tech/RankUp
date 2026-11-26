from django.core.exceptions import ValidationError as DjangoValidationError
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from apps.core.serializers import StrictInputSerializer
from apps.fares.models import FareTable
from apps.fares.serializers import FareTableSerializer
from apps.places.selectors import public_places
from apps.taxi_routes.fare_services import current_fares, submit_fare
from apps.taxi_routes.models import TaxiFare


class FareTableListView(APIView):
    """GET /fares - every current published fare table, with its source and effective date.

    Fares are general information (not about any person), so they stay open even
    when SIGN_IN_REQUIRED is on.
    """

    permission_classes = [AllowAny]
    throttle_scope = "places"

    @extend_schema(responses=FareTableSerializer(many=True))
    def get(self, request):
        tables = (
            FareTable.objects.filter(is_published=True)
            .select_related("source")
            .prefetch_related("fares")
            .order_by("operator", "-effective_from")
        )
        # Only the newest table per operator and product is current.
        latest = {}
        for table in tables:
            latest.setdefault((table.operator, table.product), table)
        return Response(FareTableSerializer(list(latest.values()), many=True).data)


class TaxiFareQuerySerializer(serializers.Serializer):
    q = serializers.CharField(max_length=80, required=False, help_text="Destination, e.g. Sandton")
    origin_place_id = serializers.UUIDField(required=False)


class TaxiFareInputSerializer(StrictInputSerializer):
    origin_place_id = serializers.UUIDField()
    destination = serializers.CharField(min_length=2, max_length=80)
    amount = serializers.DecimalField(max_digits=7, decimal_places=2)


class FareOriginSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class TaxiFareSerializer(serializers.ModelSerializer):
    origin = FareOriginSerializer(source="origin_place")
    amount = serializers.DecimalField(max_digits=7, decimal_places=2, coerce_to_string=False)
    source = serializers.CharField(source="source.name")
    status_label = serializers.SerializerMethodField()

    class Meta:
        model = TaxiFare
        fields = [
            "id",
            "origin",
            "destination_label",
            "amount",
            "reported_on",
            "source",
            "status_label",
        ]

    def get_status_label(self, obj) -> str:
        return "Reported – not confirmed. Check with the driver."


class FareSubmittedSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    review_status = serializers.CharField()
    detail = serializers.CharField()


class TaxiFareThrottle(SimpleRateThrottle):
    """5 fares a day from one phone, so nobody can flood the review queue."""

    scope = "taxi_fares"

    def get_cache_key(self, request, view):
        if request.method != "POST":
            return None
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class TaxiFareView(APIView):
    """GET /fares/taxi — approved taxi fares (newest per rank and destination).
    POST /fares/taxi — tell us what you paid; a moderator checks it before it is shown."""

    permission_classes = [AllowAny]
    throttle_classes = [TaxiFareThrottle]

    @extend_schema(parameters=[TaxiFareQuerySerializer], responses=TaxiFareSerializer(many=True))
    def get(self, request):
        query = TaxiFareQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        d = query.validated_data
        fares = current_fares().filter(origin_place__in=public_places())
        if d.get("q"):
            fares = fares.filter(destination_label__icontains=d["q"].strip())
        if d.get("origin_place_id"):
            fares = fares.filter(origin_place_id=d["origin_place_id"])
        newest = {}
        for fare in fares[:500]:
            newest.setdefault((fare.origin_place_id, fare.destination_label.lower()), fare)
        ordered = sorted(newest.values(), key=lambda f: (f.origin_place.name, f.destination_label))
        return Response(TaxiFareSerializer(ordered[:100], many=True).data)

    @extend_schema(request=TaxiFareInputSerializer, responses={201: FareSubmittedSerializer})
    def post(self, request):
        data = TaxiFareInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        d = data.validated_data
        place = get_object_or_404(public_places(), pk=d["origin_place_id"])
        try:
            fare = submit_fare(
                user=request.user,
                origin_place=place,
                destination=d["destination"],
                amount=d["amount"],
            )
        except DjangoValidationError as exc:
            raise ValidationError(exc.message_dict) from exc
        body = {
            "id": fare.id,
            "review_status": fare.review_status,
            "detail": (
                "Thanks! Our team will check this fare before it's shown to other passengers."
            ),
        }
        return Response(FareSubmittedSerializer(body).data, status=status.HTTP_201_CREATED)
