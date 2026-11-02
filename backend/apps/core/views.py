import logging

from django.db import connection
from django.http import JsonResponse
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.exceptions import PROBLEM_CONTENT_TYPE, problem

logger = logging.getLogger(__name__)


class HealthView(APIView):
    """Used by Docker / load balancer health checks. Reveals nothing but up/down."""

    permission_classes = [AllowAny]
    throttle_classes = []

    @extend_schema(
        responses=inline_serializer("Health", fields={"status": serializers.CharField()}),
    )
    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception:
            logger.exception("Health check: database unavailable")
            return Response(
                problem("service_unavailable", 503), status=503, content_type=PROBLEM_CONTENT_TYPE
            )
        return Response({"status": "ok"})


def not_found(request, exception=None):
    return JsonResponse(problem("not_found", 404), status=404, content_type=PROBLEM_CONTENT_TYPE)


def server_error(request):
    return JsonResponse(problem("server_error", 500), status=500, content_type=PROBLEM_CONTENT_TYPE)
