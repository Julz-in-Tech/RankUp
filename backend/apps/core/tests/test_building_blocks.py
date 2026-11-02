import logging
from datetime import timedelta

import pytest
from django.conf import settings
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone
from rest_framework import serializers
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from apps.core.logging import RedactQueryStringFilter
from apps.core.models import DataSource
from apps.core.pagination import StandardPagination
from apps.core.serializers import StrictInputSerializer
from apps.core.verification import VerificationStatus, is_stale

# --- Strict input (mass-assignment protection) -----------------------------------


class ProfileInput(StrictInputSerializer):
    display_name = serializers.CharField()
    id = serializers.UUIDField(read_only=True)


def test_strict_serializer_accepts_known_fields():
    s = ProfileInput(data={"display_name": "Lerato"})
    assert s.is_valid(), s.errors


def test_strict_serializer_rejects_unknown_field():
    s = ProfileInput(data={"display_name": "Lerato", "role": "admin"})
    assert not s.is_valid()
    assert s.errors == {"role": ["Unknown field."]}


def test_strict_serializer_rejects_read_only_field():
    s = ProfileInput(data={"display_name": "Lerato", "id": "00000000-0000-0000-0000-000000000000"})
    assert not s.is_valid()
    assert "id" in s.errors


# --- Pagination --------------------------------------------------------------------


def _paginate(query):
    request = Request(APIRequestFactory().get("/", query))
    paginator = StandardPagination()
    page = paginator.paginate_queryset(list(range(120)), request)
    return paginator.get_paginated_response(page).data


def test_pagination_shape_and_default_size():
    data = _paginate({})
    assert data["count"] == 120
    assert data["page"] == 1
    assert data["page_size"] == 20
    assert data["results"] == list(range(20))


def test_pagination_page_size_is_capped_at_50():
    data = _paginate({"page_size": "10000"})
    assert data["page_size"] == 50
    assert len(data["results"]) == 50


# --- Verification ------------------------------------------------------------------


def test_never_verified_is_stale():
    assert is_stale(None)


def test_recently_verified_is_not_stale():
    assert not is_stale(timezone.now() - timedelta(days=10))


def test_old_verification_is_stale():
    assert is_stale(timezone.now() - timedelta(days=181))


def test_status_labels_use_passenger_wording():
    assert VerificationStatus.VERIFIED.label == "Verified by RankUp"
    assert VerificationStatus.COMMUNITY_REPORTED.label.startswith("Reported by the community")


# --- Privacy-safe logging ------------------------------------------------------------


def test_log_filter_removes_coordinates():
    record = logging.LogRecord(
        "django.server",
        logging.INFO,
        __file__,
        1,
        '"%s" %s %s',
        ("GET /api/v1/places/nearby?lat=-26.2041&lng=28.0473 HTTP/1.1", "200", "512"),
        None,
    )
    RedactQueryStringFilter().filter(record)
    message = record.getMessage()
    assert "-26.2041" not in message
    assert "28.0473" not in message
    assert "/api/v1/places/nearby?[redacted]" in message


def test_log_filter_leaves_normal_text_alone():
    record = logging.LogRecord("x", logging.INFO, __file__, 1, "Is the database up?", None, None)
    RedactQueryStringFilter().filter(record)
    assert record.getMessage() == "Is the database up?"


def test_every_configured_log_handler_redacts_query_strings():
    """Regression: django.server once kept Django's default handler, so the dev server
    wrote ?lat=…&lng=… to the log. Every logger we configure must use redacting handlers."""
    config = settings.LOGGING
    redacting = {
        name
        for name, handler in config["handlers"].items()
        if any(
            config["filters"][f]["()"] == "apps.core.logging.RedactQueryStringFilter"
            for f in handler.get("filters", [])
        )
    }
    assert set(config["handlers"]) == redacting
    # Django's own request log must be overridden, not left on its default handler.
    assert config["loggers"]["django.server"]["propagate"] is False
    for logger in [config["root"], *config["loggers"].values()]:
        assert set(logger["handlers"]) <= redacting


# --- Production guard against dev fixtures -------------------------------------------


@pytest.mark.django_db
def test_assert_no_dev_fixtures_passes_on_clean_database():
    call_command("assert_no_dev_fixtures")


@pytest.mark.django_db
def test_assert_no_dev_fixtures_fails_when_fixture_source_exists():
    DataSource.objects.create(name="Test data", kind=DataSource.Kind.DEV_FIXTURE)
    with pytest.raises(CommandError, match="Development fixture data found"):
        call_command("assert_no_dev_fixtures")
