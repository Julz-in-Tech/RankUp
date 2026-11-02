import pytest
from django.core.exceptions import PermissionDenied
from rest_framework import exceptions

from apps.core.exceptions import PROBLEM_CONTENT_TYPE, problem_exception_handler

pytestmark = pytest.mark.django_db


def test_health_ok(api_client):
    response = api_client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_wrong_method_returns_problem_details(api_client):
    response = api_client.post("/api/v1/health", {}, format="json")
    assert response.status_code == 405
    assert response["Content-Type"] == PROBLEM_CONTENT_TYPE
    assert response.json()["type"] == "method_not_allowed"


def test_unknown_url_returns_json_404(api_client):
    response = api_client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    assert response["Content-Type"] == PROBLEM_CONTENT_TYPE
    assert response.json() == {"type": "not_found", "title": "Not found", "status": 404}


def test_validation_error_shape():
    response = problem_exception_handler(
        exceptions.ValidationError({"radius_m": ["Must be at most 50000."]}), {}
    )
    assert response.status_code == 400
    assert response.data == {
        "type": "validation_error",
        "title": "Invalid request",
        "status": 400,
        "errors": {"radius_m": ["Must be at most 50000."]},
    }


def test_throttled_sets_retry_after():
    response = problem_exception_handler(exceptions.Throttled(wait=30), {})
    assert response.status_code == 429
    assert response["Retry-After"] == "30"
    assert response.data["type"] == "throttled"


def test_django_permission_denied_maps_to_403():
    response = problem_exception_handler(PermissionDenied(), {})
    assert response.status_code == 403
    assert response.data["type"] == "permission_denied"


def test_unexpected_error_leaks_nothing():
    response = problem_exception_handler(RuntimeError("password=hunter2 at /srv/app.py"), {})
    assert response.status_code == 500
    assert response.data == {"type": "server_error", "title": "Something went wrong", "status": 500}
    assert "hunter2" not in str(response.data)
