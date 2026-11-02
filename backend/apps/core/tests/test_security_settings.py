"""Guards against someone weakening a security setting by accident."""

from django.conf import settings


def test_only_argon2_password_hashing():
    assert settings.PASSWORD_HASHERS == ["django.contrib.auth.hashers.Argon2PasswordHasher"]


def test_minimum_password_length_is_12():
    validator = next(
        v for v in settings.AUTH_PASSWORD_VALIDATORS if v["NAME"].endswith("MinimumLengthValidator")
    )
    assert validator["OPTIONS"]["min_length"] == 12


def test_session_cookie_not_readable_by_javascript():
    assert settings.SESSION_COOKIE_HTTPONLY is True
    assert settings.SESSION_COOKIE_SAMESITE == "Lax"


def test_api_denies_by_default():
    assert settings.REST_FRAMEWORK["DEFAULT_PERMISSION_CLASSES"] == [
        "rest_framework.permissions.IsAuthenticated"
    ]


def test_api_is_json_only():
    assert settings.REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"] == [
        "rest_framework.renderers.JSONRenderer"
    ]
    assert settings.REST_FRAMEWORK["DEFAULT_PARSER_CLASSES"] == [
        "rest_framework.parsers.JSONParser"
    ]


def test_request_body_limit_is_64kb():
    assert settings.DATA_UPLOAD_MAX_MEMORY_SIZE == 64 * 1024


def test_dev_fixtures_and_debug_off_by_default():
    from config.settings import base

    assert base.DEBUG is False
    assert base.ALLOW_DEV_FIXTURES is False
    assert base.ENABLE_DJANGO_ADMIN is False
    assert base.ENABLE_API_DOCS is False
