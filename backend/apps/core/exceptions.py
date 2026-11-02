"""Turn every API error into an RFC 9457 "problem details" response.

The frontend can then handle errors in one way, and no stack trace, SQL or
internal message ever reaches the user.
"""

import logging
from http import HTTPStatus

from django.core.exceptions import PermissionDenied
from django.http import Http404
from rest_framework import exceptions
from rest_framework.response import Response
from rest_framework.views import exception_handler, set_rollback

logger = logging.getLogger(__name__)

PROBLEM_CONTENT_TYPE = "application/problem+json"

TITLES = {
    400: "Invalid request",
    401: "Login required",
    403: "Not allowed",
    404: "Not found",
    405: "Method not allowed",
    409: "Conflict",
    413: "Request too large",
    415: "Unsupported media type",
    429: "Too many requests",
    500: "Something went wrong",
    503: "Service unavailable",
}


def problem(type_, status, detail=None, **extra):
    body = {"type": type_, "title": TITLES.get(status, HTTPStatus(status).phrase), "status": status}
    if detail:
        body["detail"] = detail
    body.update(extra)
    return body


def problem_exception_handler(exc, context):
    response = exception_handler(exc, context)

    if response is None:
        # Unexpected error: log everything on the server, tell the client nothing.
        logger.error("Unhandled API error", exc_info=exc)
        set_rollback()
        return Response(problem("server_error", 500), status=500, content_type=PROBLEM_CONTENT_TYPE)

    if isinstance(exc, exceptions.ValidationError):
        errors = response.data
        if not isinstance(errors, dict):
            errors = {"non_field_errors": errors}
        response.data = problem("validation_error", response.status_code, errors=errors)
    else:
        if isinstance(exc, Http404):
            code = "not_found"
        elif isinstance(exc, PermissionDenied):
            code = "permission_denied"
        else:
            code = getattr(exc, "default_code", "error")
        detail = response.data.get("detail") if isinstance(response.data, dict) else None
        response.data = problem(code, response.status_code, str(detail) if detail else None)

    response.content_type = PROBLEM_CONTENT_TYPE
    return response
